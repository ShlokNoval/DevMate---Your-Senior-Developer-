"use client";

import { useState, type FormEvent } from "react";
import { Search, Loader2, ArrowRight, AlertCircle } from "lucide-react";
import { isValidGitHubUrl } from "@/lib/utils";

interface GitHubInputProps {
  onSubmit: (url: string) => void;
  isLoading?: boolean;
  disabled?: boolean;
}

export default function GitHubInput({
  onSubmit,
  isLoading = false,
  disabled = false,
}: GitHubInputProps) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setError("Please enter a GitHub repository URL");
      return;
    }
    if (!isValidGitHubUrl(url)) {
      setError("Invalid URL. Please enter a valid GitHub repository link (e.g., https://github.com/user/repo)");
      return;
    }
    setError("");
    onSubmit(url.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-3xl mx-auto">
      <div className="relative group">
        {/* Glow border effect */}
        <div className={`absolute -inset-1.5 rounded-4xl bg-linear-to-r opacity-20 blur-xl transition-all duration-700 ${error ? "from-red-500 via-rose-400 to-red-500 group-hover:opacity-40" : "from-indigo-500 via-cyan-400 to-blue-500 group-hover:opacity-50 group-focus-within:opacity-70 group-focus-within:blur-2xl"}`} />

        <div className={`relative flex items-center gap-4 rounded-4xl border ${error ? "border-red-500/50 bg-red-50/80 dark:bg-red-950/40" : "border-slate-200/80 bg-white/70 dark:border-white/10 dark:bg-[#0a0a0f]/80"} px-6 py-4 shadow-[0_8px_30px_rgb(0,0,0,0.06)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.4)] backdrop-blur-xl transition-all duration-500 hover:scale-[1.01]`}>
          <Search className={`h-6 w-6 shrink-0 transition-colors ${error ? "text-red-400" : "text-slate-400 dark:text-white/40 group-focus-within:text-cyan-500 dark:group-focus-within:text-cyan-400"}`} />
          <input
            id="github-url-input"
            type="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError("");
            }}
            placeholder="https://github.com/username/repository"
            disabled={disabled || isLoading}
            className="flex-1 bg-transparent text-slate-900 placeholder-slate-400 dark:text-white dark:placeholder-white/30 outline-none text-lg font-mono disabled:opacity-50 transition-colors"
            autoComplete="url"
          />
          <button
            id="analyze-button"
            type="submit"
            disabled={disabled || isLoading || !url.trim()}
            className="flex items-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-cyan-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/20 transition-all hover:shadow-cyan-500/40 hover:scale-[1.03] active:scale-95 disabled:opacity-40 disabled:hover:scale-100 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Scanning
              </>
            ) : (
              <>
                Analyze
                <ArrowRight className="h-5 w-5" />
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-4 flex items-center justify-center gap-2 text-sm font-medium text-red-400 animate-in fade-in slide-in-from-top-1">
          <AlertCircle className="h-4 w-4" />
          {error}
        </p>
      )}
    </form>
  );
}
