"use client";

import { useEffect, useRef, useCallback } from "react";
import { useTheme } from "next-themes";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
  pulseSpeed: number;
  pulsePhase: number;
  type: "node" | "data" | "hub";
}

interface ParticleNetworkProps {
  className?: string;
  particleCount?: number;
  connectionDistance?: number;
  mouseRadius?: number;
}

export default function ParticleNetwork({
  className = "",
  particleCount = 120,
  connectionDistance = 160,
  mouseRadius = 220,
}: ParticleNetworkProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: -1000, y: -1000 });
  const animationRef = useRef<number>(0);
  const timeRef = useRef<number>(0);

  const { resolvedTheme } = useTheme();
  const themeRef = useRef(resolvedTheme);

  useEffect(() => {
    themeRef.current = resolvedTheme;
  }, [resolvedTheme]);

  const initParticles = useCallback(
    (width: number, height: number) => {
      const particles: Particle[] = [];
      for (let i = 0; i < particleCount; i++) {
        const rand = Math.random();
        const type = rand > 0.9 ? "hub" : rand > 0.6 ? "data" : "node";
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * (type === "hub" ? 0.3 : 0.7),
          vy: (Math.random() - 0.5) * (type === "hub" ? 0.3 : 0.7),
          radius: type === "hub" ? 3.5 + Math.random() * 1.5 : type === "data" ? 2 + Math.random() * 1.5 : 1 + Math.random() * 1,
          opacity: 0.3 + Math.random() * 0.5,
          pulseSpeed: 0.01 + Math.random() * 0.03,
          pulsePhase: Math.random() * Math.PI * 2,
          type,
        });
      }
      particlesRef.current = particles;
    },
    [particleCount]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.scale(dpr, dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      if (particlesRef.current.length === 0) {
        initParticles(window.innerWidth, window.innerHeight);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseLeave = () => {
      mouseRef.current = { x: -1000, y: -1000 };
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseleave", handleMouseLeave);

    const animate = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      timeRef.current += 1;
      const time = timeRef.current;

      ctx.clearRect(0, 0, width, height);

      const particles = particlesRef.current;
      const mouse = mouseRef.current;

      // Update positions — constant dynamic flow
      for (const p of particles) {
        // Add subtle sinusoidal drift for organic movement
        const drift = Math.sin(time * 0.005 + p.pulsePhase) * 0.08;
        p.x += p.vx + drift;
        p.y += p.vy + Math.cos(time * 0.004 + p.pulsePhase) * 0.06;

        // Wrap around edges (seamless infinite feel)
        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;
        if (p.y < -20) p.y = height + 20;
        if (p.y > height + 20) p.y = -20;

        // Mouse interaction — strong attraction with orbit effect
        const dx = mouse.x - p.x;
        const dy = mouse.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < mouseRadius && dist > 10) {
          const force = (mouseRadius - dist) / mouseRadius;
          const angle = Math.atan2(dy, dx);
          // Attract + slight perpendicular orbit
          p.vx += Math.cos(angle) * force * 0.025 + Math.cos(angle + Math.PI / 2) * force * 0.008;
          p.vy += Math.sin(angle) * force * 0.025 + Math.sin(angle + Math.PI / 2) * force * 0.008;
        }

        // Speed limits with gradual damping
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        const maxSpeed = p.type === "hub" ? 0.8 : 1.4;
        if (speed > maxSpeed) {
          p.vx *= 0.98;
          p.vy *= 0.98;
        }
        p.vx *= 0.997;
        p.vy *= 0.997;

        // Ensure minimum movement — never fully stop
        if (speed < 0.15) {
          p.vx += (Math.random() - 0.5) * 0.1;
          p.vy += (Math.random() - 0.5) * 0.1;
        }
      }

      // Draw connections
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < connectionDistance) {
            const opacity = (1 - dist / connectionDistance) * 0.2;

            // Mouse proximity boost
            const midX = (particles[i].x + particles[j].x) / 2;
            const midY = (particles[i].y + particles[j].y) / 2;
            const mouseDist = Math.sqrt((mouse.x - midX) ** 2 + (mouse.y - midY) ** 2);
            const isNearMouse = mouseDist < mouseRadius;
            const mouseBoost = isNearMouse ? (1 - mouseDist / mouseRadius) * 0.35 : 0;

            // Hub connections get extra brightness
            const isHubConnection = particles[i].type === "hub" || particles[j].type === "hub";
            const hubBoost = isHubConnection ? 0.08 : 0;

            const isDark = themeRef.current === "dark";

            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);

            if (isNearMouse) {
              ctx.strokeStyle = isDark 
                ? `rgba(239, 68, 68, ${opacity + mouseBoost + hubBoost})` // red-500
                : `rgba(220, 38, 38, ${opacity + mouseBoost + hubBoost})`; // red-600
              ctx.lineWidth = 1 + mouseBoost;
            } else {
              ctx.strokeStyle = isDark
                ? `rgba(244, 63, 94, ${opacity + hubBoost})` // rose-500
                : `rgba(225, 29, 72, ${opacity + hubBoost})`; // rose-600
              ctx.lineWidth = 0.6;
            }
            ctx.stroke();
          }
        }
      }

      // Draw particles with enhanced glow
      for (const p of particles) {
        const mouseDx = mouse.x - p.x;
        const mouseDy = mouse.y - p.y;
        const mouseDist = Math.sqrt(mouseDx * mouseDx + mouseDy * mouseDy);
        const isNearMouse = mouseDist < mouseRadius;
        const mouseProximity = isNearMouse ? 1 - mouseDist / mouseRadius : 0;

        // Pulsing opacity
        const pulse = Math.sin(time * p.pulseSpeed + p.pulsePhase) * 0.15 + 0.85;
        const finalOpacity = p.opacity * pulse;

        // Glow effect — always on, stronger near mouse
        const glowSize = isNearMouse
          ? p.radius * (3 + mouseProximity * 5)
          : p.radius * 2.5;

        const isDark = themeRef.current === "dark";

        if (p.type === "hub") {
          const rgb = isDark ? "239, 68, 68" : "220, 38, 38"; // red-500/600
          const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowSize);
          gradient.addColorStop(0, `rgba(${rgb}, ${(finalOpacity + mouseProximity * 0.4) * 0.8})`);
          gradient.addColorStop(0.4, `rgba(${rgb}, ${(finalOpacity * 0.3 + mouseProximity * 0.2)})`);
          gradient.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.beginPath();
          ctx.arc(p.x, p.y, glowSize, 0, Math.PI * 2);
          ctx.fillStyle = gradient;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgb}, ${finalOpacity + mouseProximity * 0.3})`;
          ctx.fill();
        } else if (p.type === "data") {
          const rgbGlow = isDark ? "244, 63, 94" : "225, 29, 72"; // rose-500/600
          const rgbCore = isDark ? "251, 146, 60" : "249, 115, 22"; // orange-400/500
          const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowSize);
          gradient.addColorStop(0, `rgba(${rgbGlow}, ${(finalOpacity * 0.6 + mouseProximity * 0.3)})`);
          gradient.addColorStop(1, `rgba(${rgbGlow}, 0)`);
          ctx.beginPath();
          ctx.arc(p.x, p.y, glowSize, 0, Math.PI * 2);
          ctx.fillStyle = gradient;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgbCore}, ${finalOpacity + mouseProximity * 0.3})`;
          ctx.fill();
        } else {
          const rgb = isDark ? "148, 163, 184" : "100, 116, 139";
          if (isNearMouse) {
            const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowSize * 0.6);
            gradient.addColorStop(0, `rgba(${rgb}, ${mouseProximity * 0.2})`);
            gradient.addColorStop(1, `rgba(${rgb}, 0)`);
            ctx.beginPath();
            ctx.arc(p.x, p.y, glowSize * 0.6, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgb}, ${finalOpacity * 0.5 + mouseProximity * 0.3})`;
          ctx.fill();
        }
      }

      // Mouse glow halo
      if (mouse.x > 0 && mouse.y > 0) {
        const isDark = themeRef.current === "dark";
        const rgb = isDark ? "239, 68, 68" : "220, 38, 38"; // red-500/600
        const opacityMultiplier = isDark ? 1 : 1.5;
        const gradient = ctx.createRadialGradient(
          mouse.x, mouse.y, 0,
          mouse.x, mouse.y, mouseRadius * 0.8
        );
        gradient.addColorStop(0, `rgba(${rgb}, ${0.06 * opacityMultiplier})`);
        gradient.addColorStop(0.3, `rgba(${rgb}, ${0.03 * opacityMultiplier})`);
        gradient.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, mouseRadius * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
      }

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
      cancelAnimationFrame(animationRef.current);
    };
  }, [initParticles, connectionDistance, mouseRadius]);

  return (
    <canvas
      ref={canvasRef}
      className={`fixed inset-0 pointer-events-auto z-0 ${className}`}
      style={{ width: "100vw", height: "100vh" }}
    />
  );
}
