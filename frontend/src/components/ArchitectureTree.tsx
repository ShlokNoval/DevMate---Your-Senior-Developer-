"use client";

import { Folder, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";
import type { FolderInfo } from "@/types/analysis";
import { soundEngine } from "@/utils/sounds";

interface ArchitectureTreeProps {
  folders: FolderInfo[];
  criticalFiles: string[];
  onFileClick?: (file: string) => void;
  showTechnicalLabels?: boolean;
}

export default function ArchitectureTree({
  folders,
  criticalFiles,
  onFileClick,
  showTechnicalLabels = false,
}: ArchitectureTreeProps) {
  // Check if a folder contains any critical files
  const isCriticalFolder = (folderPath: string): boolean => {
    return criticalFiles.some((file) =>
      file.toLowerCase().startsWith(folderPath.toLowerCase())
    );
  };

  return (
    <div className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-500 mb-4 transition-colors dark:text-white/40">
        <Folder className="h-4 w-4" />
        Folder Structure
        <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-600 transition-colors dark:bg-amber-500/10 dark:text-amber-400">
          {showTechnicalLabels ? "M1" : "Included"}
        </span>
      </h3>

      <div className="space-y-1.5">
        {folders.map((folder, index) => {
          const critical = isCriticalFolder(folder.path);
          return (
            <motion.div
              key={folder.path}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.08 }}
              className={`group rounded-lg border p-3 transition-all hover:bg-slate-50 dark:hover:bg-white/5 ${
                critical
                  ? "border-red-500/20 bg-red-50 dark:bg-red-950/10"
                  : "border-slate-200 bg-white dark:border-white/5 dark:bg-white/[0.02]"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <Folder
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    critical ? "text-red-400" : "text-amber-400"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-medium text-slate-800 truncate transition-colors dark:text-white/90">
                      {folder.path}
                    </span>
                    {critical && (
                      <span className="flex items-center gap-1 shrink-0 rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Critical
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed transition-colors dark:text-white/50">
                    {folder.description}
                  </p>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Critical files list */}
      {criticalFiles.length > 0 && (
        <div className="mt-6">
          <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-500 mb-3 transition-colors dark:text-white/40">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            Critical Files
            <span className="ml-auto rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-600 transition-colors dark:bg-red-500/10 dark:text-red-400">
              {showTechnicalLabels ? "B1" : "Included"}
            </span>
          </h3>
          <div className="space-y-1">
            {criticalFiles.map((file, index) => (
              <motion.div
                key={file}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => onFileClick?.(file)}
                onMouseEnter={() => soundEngine.playTick()}
                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-mono transition-all ${
                  onFileClick ? "cursor-pointer hover:bg-red-100 hover:scale-[1.01] dark:hover:bg-red-900/30" : ""
                } border-red-500/20 bg-red-50 text-red-600 dark:border-red-500/10 dark:bg-red-950/10 dark:text-red-300`}
              >
                <span className="relative flex h-1.5 w-1.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-1.5 w-1.5 rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
                </span>
                {file}
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
