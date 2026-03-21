"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

export default function CustomCursor() {
  const [isHovering, setIsHovering] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  
  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);

  const springConfig = { damping: 25, stiffness: 300 };
  const cursorXSpring = useSpring(cursorX, springConfig);
  const cursorYSpring = useSpring(cursorY, springConfig);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Only mount on desktop/fine pointers
    if (window.matchMedia("(hover: none)").matches) return;

    const updateMousePosition = (e: MouseEvent) => {
      cursorX.set(e.clientX);
      cursorY.set(e.clientY);
      if (!isVisible) setIsVisible(true);
      
      const target = e.target as HTMLElement;
      if (!target) return;
      
      const computedCursor = window.getComputedStyle(target).getPropertyValue("cursor");
      const isInteractive = 
        computedCursor === "pointer" ||
        computedCursor === "text" ||
        target.closest("a") !== null ||
        target.closest("button") !== null ||
        target.tagName.toLowerCase() === "input";
        
      setIsHovering(isInteractive);
    };

    const handleMouseLeave = () => setIsVisible(false);
    const handleMouseEnter = () => setIsVisible(true);

    window.addEventListener("mousemove", updateMousePosition);
    window.addEventListener("mouseout", handleMouseLeave);
    window.addEventListener("mouseover", handleMouseEnter);
    
    return () => {
      window.removeEventListener("mousemove", updateMousePosition);
      window.removeEventListener("mouseout", handleMouseLeave);
      window.removeEventListener("mouseover", handleMouseEnter);
    };
  }, [cursorX, cursorY, isVisible]);

  if (!mounted) return null;

  return (
    <div className={`hidden sm:block pointer-events-none transition-opacity duration-300 ${isVisible ? 'opacity-100' : 'opacity-0'}`}>
      {/* Guidelines (Techy Radar effect) */}
      <motion.div 
        className="fixed top-0 left-0 right-0 h-[1px] bg-slate-900/10 dark:bg-cyan-500/20 z-[9998]"
        style={{ y: cursorYSpring }}
      />
      <motion.div 
        className="fixed top-0 bottom-0 left-0 w-[1px] bg-slate-900/10 dark:bg-cyan-500/20 z-[9998]"
        style={{ x: cursorXSpring }}
      />

      {/* Main Cursor Ring */}
      <motion.div
        className="fixed top-0 left-0 z-[9999] h-10 w-10 -ml-5 -mt-5 rounded-full border-[1.5px] border-slate-700/40 bg-slate-900/5 dark:border-cyan-400/50 dark:bg-cyan-500/10 flex items-center justify-center will-change-transform"
        style={{
          x: cursorXSpring,
          y: cursorYSpring,
        }}
        animate={{
          scale: isHovering ? 1.4 : 1,
          borderColor: isHovering ? "rgba(6, 182, 212, 0.8)" : "",
        }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
      >
        {isHovering && (
          <div className="h-1.5 w-1.5 rounded-full bg-cyan-600 dark:bg-cyan-300 animate-ping absolute" />
        )}
      </motion.div>

      {/* Center Dot (fastest response) */}
      <motion.div
        className="fixed top-0 left-0 z-[10000] h-1.5 w-1.5 -ml-[3px] -mt-[3px] rounded-full bg-slate-800 dark:bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)] dark:shadow-[0_0_10px_rgba(255,255,255,0.8)]"
        style={{
          x: cursorX,
          y: cursorY,
        }}
        animate={{
          scale: isHovering ? 0 : 1.2,
        }}
        transition={{ duration: 0.15 }}
      />
    </div>
  );
}
