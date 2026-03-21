package main

import (
	"bufio"
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/google/uuid"
	"github.com/joho/godotenv"
	_ "github.com/lib/pq"
)

type analyzeRequest struct {
	RepoURL string `json:"repo_url"`
}

type cacheEntry struct {
	payload   []byte
	expiresAt time.Time
}

type hotCache struct {
	mu      sync.RWMutex
	entries map[string]cacheEntry
	ttl     time.Duration
}

type inflightCall struct {
	done chan struct{}
	resp []byte
	src  string
	err  error
}

type requestCoordinator struct {
	mu    sync.Mutex
	calls map[string]*inflightCall
}

var aiHTTPClient = &http.Client{
	Timeout: 120 * time.Second,
	Transport: &http.Transport{
		MaxIdleConns:        100,
		MaxIdleConnsPerHost: 20,
		IdleConnTimeout:     90 * time.Second,
	},
}

func newHotCache() *hotCache {
	ttlSeconds := 300
	if raw := strings.TrimSpace(os.Getenv("HOT_CACHE_TTL_SECONDS")); raw != "" {
		if parsed, err := time.ParseDuration(raw + "s"); err == nil {
			return &hotCache{entries: make(map[string]cacheEntry), ttl: parsed}
		}
	}
	return &hotCache{entries: make(map[string]cacheEntry), ttl: time.Duration(ttlSeconds) * time.Second}
}

func (cache *hotCache) get(key string) []byte {
	now := time.Now()

	cache.mu.RLock()
	entry, found := cache.entries[key]
	cache.mu.RUnlock()

	if !found {
		return nil
	}
	if now.After(entry.expiresAt) {
		cache.mu.Lock()
		delete(cache.entries, key)
		cache.mu.Unlock()
		return nil
	}
	return append([]byte(nil), entry.payload...)
}

func (cache *hotCache) set(key string, payload []byte) {
	cache.mu.Lock()
	cache.entries[key] = cacheEntry{
		payload:   append([]byte(nil), payload...),
		expiresAt: time.Now().Add(cache.ttl),
	}
	cache.mu.Unlock()
}

func newRequestCoordinator() *requestCoordinator {
	return &requestCoordinator{calls: make(map[string]*inflightCall)}
}

func (coordinator *requestCoordinator) do(key string, fn func() ([]byte, string, error)) ([]byte, string, error) {
	coordinator.mu.Lock()
	if existing, found := coordinator.calls[key]; found {
		coordinator.mu.Unlock()
		<-existing.done
		return append([]byte(nil), existing.resp...), existing.src, existing.err
	}

	call := &inflightCall{done: make(chan struct{})}
	coordinator.calls[key] = call
	coordinator.mu.Unlock()

	resp, src, err := fn()
	call.resp = append([]byte(nil), resp...)
	call.src = src
	call.err = err
	close(call.done)

	coordinator.mu.Lock()
	delete(coordinator.calls, key)
	coordinator.mu.Unlock()

	return resp, src, err
}

func main() {
	if err := godotenv.Load(); err != nil {
		log.Printf("godotenv: .env not found or not loaded (%v)", err)
	}

	neonDBURL := strings.TrimSpace(os.Getenv("NEON_DB_URL"))
	aiEngineURL := strings.TrimSpace(os.Getenv("AI_ENGINE_URL"))

	if neonDBURL == "" {
		log.Fatal("NEON_DB_URL is required")
	}
	if aiEngineURL == "" {
		log.Fatal("AI_ENGINE_URL is required")
	}

	db, err := sql.Open("postgres", neonDBURL)
	if err != nil {
		log.Fatalf("failed to open database connection: %v", err)
	}
	defer db.Close()

	db.SetMaxOpenConns(20)
	db.SetMaxIdleConns(10)
	db.SetConnMaxLifetime(30 * time.Minute)

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := db.PingContext(ctx); err != nil {
		log.Fatalf("failed to ping database: %v", err)
	}

	if err := createTableIfNotExists(ctx, db); err != nil {
		log.Fatalf("failed to ensure schema: %v", err)
	}

	hotCacheStore := newHotCache()
	coordinator := newRequestCoordinator()

	app := fiber.New(fiber.Config{
		AppName:      "RAGBuster Gateway",
		ErrorHandler: fiber.DefaultErrorHandler,
		ReadTimeout:  120 * time.Second,
		WriteTimeout: 120 * time.Second,
	})

	app.Use(cors.New(cors.Config{
		AllowOrigins: "*",
		AllowHeaders: "Origin, Content-Type, Accept, Authorization",
		AllowMethods: "GET,POST,PUT,DELETE,OPTIONS",
		ExposeHeaders: "Content-Type",
		MaxAge:       600,
	}))

	app.Get("/health", func(c *fiber.Ctx) error {
		return c.Status(http.StatusOK).JSON(fiber.Map{"status": "Gateway OK"})
	})

	app.Get("/api/analyze", func(c *fiber.Ctx) error {
		repoURL := strings.TrimSpace(c.Query("url"))
		forceRefresh := strings.EqualFold(strings.TrimSpace(c.Query("force_refresh")), "true") || strings.TrimSpace(c.Query("force_refresh")) == "1"
		if repoURL == "" {
			return c.Status(http.StatusBadRequest).JSON(fiber.Map{
				"error": "missing required query parameter: url",
			})
		}

		requestCtx, cancelRequest := context.WithTimeout(context.Background(), 5*time.Minute)
		defer cancelRequest()

		analysis, source, err := resolveAnalysis(
			requestCtx,
			db,
			hotCacheStore,
			coordinator,
			aiEngineURL,
			repoURL,
			forceRefresh,
		)
		if err != nil {
			log.Printf("failed to resolve analysis for %s: %v", repoURL, err)
			return c.Status(http.StatusBadGateway).JSON(fiber.Map{"error": "analysis request failed"})
		}

		analysis, err = withGatewayMeta(analysis, source)
		if err != nil {
			log.Printf("failed to annotate gateway metadata for %s: %v", repoURL, err)
			return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "failed to annotate gateway metadata"})
		}

		c.Set(fiber.HeaderContentType, fiber.MIMEApplicationJSON)
		return c.Status(http.StatusOK).Send(analysis)
	})

	app.Get("/api/analyze/stream", func(c *fiber.Ctx) error {
		repoURL := strings.TrimSpace(c.Query("url"))
		forceRefresh := strings.EqualFold(strings.TrimSpace(c.Query("force_refresh")), "true") || strings.TrimSpace(c.Query("force_refresh")) == "1"
		if repoURL == "" {
			return c.Status(http.StatusBadRequest).JSON(fiber.Map{
				"error": "missing required query parameter: url",
			})
		}

		c.Set(fiber.HeaderContentType, "text/event-stream")
		c.Set("Cache-Control", "no-cache")
		c.Set("Connection", "keep-alive")
		c.Set("X-Accel-Buffering", "no")

		c.Context().SetBodyStreamWriter(func(writer *bufio.Writer) {
			var writerMu sync.Mutex
			sendEvent := func(eventType string, message string, data any) {
				payload := map[string]any{
					"type":    eventType,
					"message": message,
				}
				if data != nil {
					payload["data"] = data
				}

				encoded, err := json.Marshal(payload)
				if err != nil {
					return
				}
				writerMu.Lock()
				_, _ = fmt.Fprintf(writer, "data: %s\n\n", encoded)
				_ = writer.Flush()
				writerMu.Unlock()
			}

			sendEvent("system", "Connecting to analysis services...", nil)

			requestCtx, cancelRequest := context.WithTimeout(context.Background(), 5*time.Minute)
			defer cancelRequest()

			heartbeatDone := make(chan struct{})
			defer close(heartbeatDone)
			go func() {
				ticker := time.NewTicker(10 * time.Second)
				defer ticker.Stop()
				for {
					select {
					case <-heartbeatDone:
						return
					case <-ticker.C:
						sendEvent("progress", "Still analyzing repository...", nil)
					}
				}
			}()

			sendEvent("system", "Checking in-memory cache...", nil)
			if !forceRefresh {
				if hot := hotCacheStore.get(repoURL); hot != nil {
					annotated, err := withGatewayMeta(hot, "hot-cache")
					if err != nil {
						log.Printf("stream hot cache annotation failed for %s: %v", repoURL, err)
						sendEvent("error", "Cached response annotation failed.", nil)
						return
					}

					parsedPayload, err := parseJSONBytes(annotated)
					if err != nil {
						log.Printf("stream hot cache parse failed for %s: %v", repoURL, err)
						sendEvent("error", "Cached response was invalid.", nil)
						return
					}
					sendEvent("complete", "Analysis complete (hot cache hit).", parsedPayload)
					return
				}
			}

			sendEvent("progress", "Resolving from NeonDB / AI engine...", nil)
			analysis, source, err := resolveAnalysis(
				requestCtx,
				db,
				hotCacheStore,
				coordinator,
				aiEngineURL,
				repoURL,
				forceRefresh,
			)
			if err != nil {
				log.Printf("stream analysis resolution failed for %s: %v", repoURL, err)
				sendEvent("error", "Failed to resolve analysis.", nil)
				return
			}

			analysis, err = withGatewayMeta(analysis, source)
			if err != nil {
				log.Printf("stream metadata annotation failed for %s: %v", repoURL, err)
				sendEvent("error", "Failed to annotate analysis metadata.", nil)
				return
			}

			parsedPayload, err := parseJSONBytes(analysis)
			if err != nil {
				log.Printf("stream response parse failed for %s: %v", repoURL, err)
				sendEvent("error", "AI engine returned invalid JSON.", nil)
				return
			}

			sendEvent("complete", fmt.Sprintf("Analysis complete (%s).", source), parsedPayload)
		})

		return nil
	})

	port := os.Getenv("PORT")
	if strings.TrimSpace(port) == "" {
		port = "8080"
	}

	log.Printf("gateway-go listening on :%s", port)
	if err := app.Listen(fmt.Sprintf(":%s", port)); err != nil {
		log.Fatalf("failed to start fiber app: %v", err)
	}
}

func createTableIfNotExists(ctx context.Context, db *sql.DB) error {
	query := `
CREATE TABLE IF NOT EXISTS codebase_reports (
	id UUID PRIMARY KEY,
	repo_url TEXT UNIQUE NOT NULL,
	status VARCHAR(32) NOT NULL,
	analysis_json JSONB NOT NULL,
	created_at TIMESTAMP NOT NULL DEFAULT NOW()
);`
	_, err := db.ExecContext(ctx, query)
	return err
}

func getCachedAnalysis(ctx context.Context, db *sql.DB, repoURL string) ([]byte, error) {
	var raw json.RawMessage
	err := db.QueryRowContext(ctx, `SELECT analysis_json FROM codebase_reports WHERE repo_url = $1`, repoURL).Scan(&raw)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	if len(raw) == 0 {
		return nil, nil
	}
	return raw, nil
}

func resolveAnalysis(
	ctx context.Context,
	db *sql.DB,
	hotCacheStore *hotCache,
	coordinator *requestCoordinator,
	aiEngineURL string,
	repoURL string,
	forceRefresh bool,
) ([]byte, string, error) {
	if !forceRefresh {
		if hot := hotCacheStore.get(repoURL); hot != nil {
			return hot, "hot-cache", nil
		}
	}

	if forceRefresh {
		aiResp, aiErr := fetchFromAIEngine(ctx, aiEngineURL, repoURL)
		if aiErr != nil {
			return nil, "", aiErr
		}

		hotCacheStore.set(repoURL, aiResp)
		saveAnalysisAsync(db, repoURL, aiResp)
		return aiResp, "ai-engine", nil
	}

	sharedResp, source, err := coordinator.do(repoURL, func() ([]byte, string, error) {
		if hot := hotCacheStore.get(repoURL); hot != nil {
			return hot, "hot-cache", nil
		}

		dbCtx, cancelDB := context.WithTimeout(ctx, 3*time.Second)
		cached, cacheErr := getCachedAnalysis(dbCtx, db, repoURL)
		cancelDB()
		if cacheErr == nil && cached != nil {
			hotCacheStore.set(repoURL, cached)
			return cached, "neondb-cache", nil
		}
		if cacheErr != nil {
			log.Printf("non-blocking db cache lookup failure for %s: %v", repoURL, cacheErr)
		}

		aiResp, aiErr := fetchFromAIEngine(ctx, aiEngineURL, repoURL)
		if aiErr != nil {
			return nil, "", aiErr
		}

		hotCacheStore.set(repoURL, aiResp)
		saveAnalysisAsync(db, repoURL, aiResp)
		return aiResp, "ai-engine", nil
	})
	if err != nil {
		return nil, "", err
	}
	return sharedResp, source, nil
}

func saveAnalysisAsync(db *sql.DB, repoURL string, analysis []byte) {
	go func() {
		persistCtx, cancelPersist := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancelPersist()

		if err := saveAnalysis(persistCtx, db, repoURL, analysis); err != nil {
			log.Printf("async persistence failed for %s: %v", repoURL, err)
		}
	}()
}

func fetchFromAIEngine(ctx context.Context, aiEngineURL string, repoURL string) ([]byte, error) {
	payload, err := json.Marshal(analyzeRequest{RepoURL: repoURL})
	if err != nil {
		return nil, err
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodPost, strings.TrimRight(aiEngineURL, "/")+"/analyze", bytes.NewBuffer(payload))
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")

	response, err := aiHTTPClient.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()

	body := new(bytes.Buffer)
	if _, err := body.ReadFrom(response.Body); err != nil {
		return nil, err
	}

	if response.StatusCode < 200 || response.StatusCode > 299 {
		return nil, fmt.Errorf("ai engine returned %d: %s", response.StatusCode, body.String())
	}

	if !json.Valid(body.Bytes()) {
		return nil, fmt.Errorf("ai engine returned invalid json")
	}

	return body.Bytes(), nil
}

func parseJSONBytes(raw []byte) (map[string]any, error) {
	var parsed map[string]any
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return nil, err
	}
	return parsed, nil
}

func withGatewayMeta(raw []byte, source string) ([]byte, error) {
	parsed, err := parseJSONBytes(raw)
	if err != nil {
		return nil, err
	}

	parsed["gateway_meta"] = map[string]any{
		"source":      source,
		"cache_hit":   source == "hot-cache" || source == "neondb-cache",
		"generated_at": time.Now().UTC().Format(time.RFC3339),
	}

	annotated, err := json.Marshal(parsed)
	if err != nil {
		return nil, err
	}
	return annotated, nil
}

func saveAnalysis(ctx context.Context, db *sql.DB, repoURL string, analysis []byte) error {
	query := `
INSERT INTO codebase_reports (id, repo_url, status, analysis_json)
VALUES ($1, $2, 'completed', $3::jsonb)
ON CONFLICT (repo_url)
DO UPDATE SET
	status = EXCLUDED.status,
	analysis_json = EXCLUDED.analysis_json,
	created_at = NOW();`

	_, err := db.ExecContext(ctx, query, uuid.New().String(), repoURL, string(analysis))
	return err
}
