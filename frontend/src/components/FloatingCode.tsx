"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const codeSnippets = [
  { lang: "go", file: "main.go", lines: ['func main() {', '  app := fiber.New()', '  app.Use(cors.New())', '  db.Connect()', '  app.Listen(":8080")', '}'] },
  { lang: "python", file: "ast_parser.py", lines: ['import ast', '', 'def parse(code):', '  tree = ast.parse(code)', '  return extract(tree)'] },
  { lang: "javascript", file: "routes.js", lines: ['router.get("/api/analyze",', '  validateUrl,', '  rateLimit,', '  analyzeController', ')'] },
  { lang: "typescript", file: "types.ts", lines: ['interface Node {', '  id: string', '  label: string', '  deps: Node[]', '}'] },
  { lang: "yaml", file: "docker-compose.yml", lines: ['services:', '  gateway:', '    build: ./gateway-go', '    ports:', '      - "8080:8080"'] },
  { lang: "sql", file: "schema.sql", lines: ['CREATE TABLE reports (', '  id UUID PRIMARY KEY,', '  repo_url TEXT UNIQUE,', '  report_data JSONB', ');'] },
];

interface FloatingCodeProps {
  className?: string;
}

export default function FloatingCode({ className = "" }: FloatingCodeProps) {
  const [activeSnippets, setActiveSnippets] = useState<number[]>([0, 2, 4]);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveSnippets((prev) => {
        const next = [...prev];
        const indexToChange = Math.floor(Math.random() * next.length);
        let newSnippet;
        do {
          newSnippet = Math.floor(Math.random() * codeSnippets.length);
        } while (next.includes(newSnippet));
        next[indexToChange] = newSnippet;
        return next;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const positions = [
    { top: "8%", left: "3%", rotate: -3 },
    { top: "55%", right: "2%", rotate: 2 },
    { bottom: "8%", left: "5%", rotate: 1 },
  ];

  return (
    <div className={`absolute inset-0 pointer-events-none overflow-hidden ${className}`}>
      <AnimatePresence mode="popLayout">
        {activeSnippets.map((snippetIdx, posIdx) => {
          const snippet = codeSnippets[snippetIdx];
          const pos = positions[posIdx];
          return (
            <motion.div
              key={`${posIdx}-${snippetIdx}`}
              initial={{ opacity: 0, scale: 0.8, filter: "blur(8px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
              transition={{ duration: 1.2, ease: "easeInOut" }}
              className="absolute hidden lg:block"
              style={{
                ...pos,
                transform: `rotate(${pos.rotate}deg)`,
              }}
            >
              <div className="w-56 rounded-2xl border border-slate-200/80 bg-white/80 backdrop-blur-md shadow-[0_8px_30px_rgb(0,0,0,0.08)] overflow-hidden transition-colors dark:border-white/6 dark:bg-[#0a0a12]/70 dark:shadow-[0_8px_30px_rgb(0,0,0,0.4)]">
                {/* Title bar */}
                <div className="flex items-center gap-1.5 border-b border-slate-200/80 px-3 py-1.5 transition-colors dark:border-white/4">
                  <span className="h-2 w-2 rounded-full bg-red-400 dark:bg-red-500/40" />
                  <span className="h-2 w-2 rounded-full bg-yellow-400 dark:bg-yellow-500/40" />
                  <span className="h-2 w-2 rounded-full bg-green-400 dark:bg-green-500/40" />
                  <span className="ml-2 text-[9px] font-mono font-medium text-slate-500 transition-colors dark:text-white/20">{snippet.file}</span>
                </div>
                {/* Code lines */}
                <div className="px-3 py-2 space-y-0.5">
                  {snippet.lines.map((line, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -5 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + i * 0.08 }}
                      className="flex items-center gap-2"
                    >
                      <span className="text-[9px] font-mono text-slate-400 w-3 text-right select-none transition-colors dark:text-white/10">
                        {i + 1}
                      </span>
                      <span className="text-[10px] font-mono text-slate-700 leading-relaxed transition-colors dark:text-white/25">
                        {line}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
