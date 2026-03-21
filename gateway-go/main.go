package main

import (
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

	app := fiber.New(fiber.Config{
		AppName:      "RAGBuster Gateway",
		ErrorHandler: fiber.DefaultErrorHandler,
	})

	app.Use(cors.New(cors.Config{
		AllowOrigins: "*",
		AllowHeaders: "Origin, Content-Type, Accept, Authorization",
		AllowMethods: "GET,POST,PUT,DELETE,OPTIONS",
	}))

	app.Get("/health", func(c *fiber.Ctx) error {
		return c.Status(http.StatusOK).JSON(fiber.Map{"status": "Gateway OK"})
	})

	app.Get("/api/analyze", func(c *fiber.Ctx) error {
		repoURL := strings.TrimSpace(c.Query("url"))
		if repoURL == "" {
			return c.Status(http.StatusBadRequest).JSON(fiber.Map{
				"error": "missing required query parameter: url",
			})
		}

		requestCtx, cancelRequest := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancelRequest()

		cached, err := getCachedAnalysis(requestCtx, db, repoURL)
		if err != nil {
			log.Printf("cache lookup failed for %s: %v", repoURL, err)
			return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "database cache lookup failed"})
		}
		if cached != nil {
			c.Set(fiber.HeaderContentType, fiber.MIMEApplicationJSON)
			return c.Status(http.StatusOK).Send(cached)
		}

		aiResp, err := fetchFromAIEngine(requestCtx, aiEngineURL, repoURL)
		if err != nil {
			log.Printf("ai engine request failed for %s: %v", repoURL, err)
			return c.Status(http.StatusBadGateway).JSON(fiber.Map{"error": "ai engine request failed"})
		}

		if err := saveAnalysis(requestCtx, db, repoURL, aiResp); err != nil {
			log.Printf("failed to persist analysis for %s: %v", repoURL, err)
			return c.Status(http.StatusInternalServerError).JSON(fiber.Map{"error": "failed to persist analysis"})
		}

		c.Set(fiber.HeaderContentType, fiber.MIMEApplicationJSON)
		return c.Status(http.StatusOK).Send(aiResp)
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

	client := &http.Client{Timeout: 45 * time.Second}
	response, err := client.Do(request)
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
