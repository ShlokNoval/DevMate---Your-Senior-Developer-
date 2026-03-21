"use client";

import { motion } from "framer-motion";

export default function TronGithubBg() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0 flex items-center justify-center">
      {/* Background glow layers */}
      <div className="absolute top-[20%] left-[20%] w-[50%] h-[50%] rounded-full bg-red-600/10 dark:bg-red-600/20 blur-[150px] mix-blend-screen animate-pulse duration-[8000ms]" />
      <div className="absolute bottom-[10%] right-[10%] w-[40%] h-[40%] rounded-full bg-red-700/10 dark:bg-red-800/30 blur-[120px] mix-blend-screen animate-pulse duration-[10000ms] delay-1000" />
      
      {/* Large Glowing Octocat */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 0.15, scale: 1 }}
        transition={{ duration: 2, ease: "easeOut" }}
        className="relative w-[800px] h-[800px] sm:w-[1000px] sm:h-[1000px] opacity-15 dark:opacity-20"
      >
        <svg
          viewBox="0 0 24 24"
          className="w-full h-full text-red-600 dark:text-red-500 stroke-current"
          fill="none"
          strokeWidth="0.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            filter: "drop-shadow(0 0 20px rgba(220, 38, 38, 0.6))",
          }}
        >
          <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.379.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.416 22 12c0-5.523-4.477-10-10-10z" />
          
          {/* Internal circuit-like lines for Tron aesthetic */}
          <path d="M12 6.836v15.164M7.445 12.5a4.555 4.555 0 0 0 9.11 0" strokeDasharray="0.5 1" opacity="0.6" />
          <path d="M6 14 l -4 2 M18 14 l 4 2" strokeDasharray="0.5 1" opacity="0.5" />
          
          {/* Glowing nodes on the path */}
          <circle cx="12" cy="6.836" r="0.3" fill="currentColor" />
          <circle cx="7.445" cy="12.5" r="0.3" fill="currentColor" />
          <circle cx="16.555" cy="12.5" r="0.3" fill="currentColor" />
          <circle cx="12" cy="22" r="0.3" fill="currentColor" />
        </svg>
      </motion.div>
      
      {/* Horizontal & Vertical grid laser lines */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(220,38,38,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(220,38,38,0.05)_1px,transparent_1px)] bg-[size:60px_60px] dark:bg-[linear-gradient(rgba(220,38,38,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(220,38,38,0.1)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_20%,transparent_100%)]" />
    </div>
  );
}
