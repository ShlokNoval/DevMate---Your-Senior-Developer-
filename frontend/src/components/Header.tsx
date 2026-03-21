"use client";

import Link from "next/link";
import { Hexagon, Github } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function Header() {
  return (
    <div className="fixed top-6 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none">
      <header className="pointer-events-auto flex h-14 w-full max-w-4xl items-center justify-between rounded-4xl border border-slate-200/80 bg-white/70 px-4 shadow-[0_8px_30px_rgb(0,0,0,0.06)] backdrop-blur-xl transition-all duration-500 dark:border-white/10 dark:bg-[#0a0a0f]/80 dark:shadow-[0_8px_30px_rgb(0,0,0,0.4)]">
        {/* Logo */}
        <Link href="/" className="group flex items-center gap-2.5 ml-1">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-linear-to-br from-red-600 to-orange-500 shadow-md shadow-red-500/20 transition-all group-hover:scale-105 group-hover:shadow-red-500/40">
            <Hexagon className="h-4 w-4 text-white fill-white/20" />
          </div>
          <div className="flex flex-col">
            <span className="text-[15px] font-bold tracking-tight text-slate-900 transition-colors dark:text-white leading-none">
              Dev<span className="text-red-600 dark:text-red-500">Mate</span>
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-widest text-slate-400 transition-colors dark:text-white/40 mt-0.5">
              Your senior developer
            </span>
          </div>
        </Link>

        {/* Nav */}
        <nav className="flex items-center gap-2">
          <ThemeToggle />
          <a
            href="https://github.com/Pswaikar1742/Wings_RAGBuster"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm transition-all hover:bg-slate-50 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white/70 dark:hover:border-white/20 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Github className="h-3.5 w-3.5" />
            GitHub
          </a>
        </nav>
      </header>
    </div>
  );
}
