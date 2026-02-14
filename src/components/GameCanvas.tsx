"use client";

import { useRef, useEffect, useCallback, type RefObject } from "react";
import { drawGame } from "@/lib/renderer";
import { send } from "@/lib/socket";
import type { GameState } from "@/lib/types";
import styles from "./GameCanvas.module.css";

const MAX_DPR = 2; // cap pixel ratio for mobile performance

interface GameCanvasProps {
  gameStateRef: RefObject<GameState | null>;
}

export default function GameCanvas({ gameStateRef }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number>(0);
  const dprRef = useRef(1);
  const lastInputTime = useRef(0);

  // Resize canvas to fill container while maintaining 16:9
  const resize = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const containerW = container.clientWidth;
    const containerH = container.clientHeight;
    const aspect = 16 / 9;

    let w: number, h: number;
    if (containerW / containerH > aspect) {
      h = containerH;
      w = h * aspect;
    } else {
      w = containerW;
      h = w / aspect;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    dprRef.current = dpr;

    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(dpr, dpr);
    }
  }, []);

  useEffect(() => {
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [resize]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const loop = () => {
      const state = gameStateRef.current;
      if (state) {
        const dpr = dprRef.current;
        const logicalW = canvas.width / dpr;
        const logicalH = canvas.height / dpr;
        ctx.save();
        ctx.clearRect(0, 0, logicalW, logicalH);
        drawGame(ctx, { width: logicalW, height: logicalH } as HTMLCanvasElement, state);
        ctx.restore();
      }
      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animRef.current);
  }, [gameStateRef]);

  // Throttled input sender — max ~60 sends/sec
  const sendInput = useCallback((y: number) => {
    const now = performance.now();
    if (now - lastInputTime.current < 16) return; // ~60hz cap
    lastInputTime.current = now;
    send({ type: "input", paddleY: Math.max(0, Math.min(1, y)) });
  }, []);

  // Mouse input
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      sendInput((e.clientY - rect.top) / rect.height);
    },
    [sendInput]
  );

  // Touch input
  const handleTouch = useCallback(
    (e: React.TouchEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const touch = e.touches[0];
      if (!touch) return;
      const rect = canvas.getBoundingClientRect();
      sendInput((touch.clientY - rect.top) / rect.height);
    },
    [sendInput]
  );

  return (
    <div ref={containerRef} className={styles.container}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        onMouseMove={handleMouseMove}
        onTouchStart={handleTouch}
        onTouchMove={handleTouch}
      />
    </div>
  );
}
