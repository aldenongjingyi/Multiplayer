import type { GameState } from "./types";

const PADDLE_HEIGHT = 0.15;
const PADDLE_WIDTH = 0.015;
const PADDLE_X_LEFT = 0.04;
const PADDLE_X_RIGHT = 1 - 0.04;
const BALL_RADIUS = 0.012;

const BG_COLOR = "#0a0a0f";
const LINE_COLOR = "rgba(255, 255, 255, 0.08)";
const BORDER_COLOR = "rgba(255, 255, 255, 0.15)";
const GOAL_COLOR = "rgba(255, 107, 107, 0.12)";
const PADDLE_COLOR = "#e8e8f0";
const BALL_COLOR = "#ffffff";
const BALL_GLOW = "rgba(108, 92, 231, 0.6)";

export function drawGame(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  state: GameState
): void {
  const w = canvas.width;
  const h = canvas.height;

  // Background
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, w, h);

  // Goal zones (subtle red tint behind paddles)
  const goalW = PADDLE_X_LEFT * w;
  ctx.fillStyle = GOAL_COLOR;
  ctx.fillRect(0, 0, goalW, h);
  ctx.fillRect(w - goalW, 0, goalW, h);

  // Top & bottom borders
  const borderW = 2;
  ctx.fillStyle = BORDER_COLOR;
  ctx.fillRect(0, 0, w, borderW);
  ctx.fillRect(0, h - borderW, w, borderW);

  // Left & right edges
  ctx.fillRect(0, 0, borderW, h);
  ctx.fillRect(w - borderW, 0, borderW, h);

  // Center line
  ctx.setLineDash([h * 0.02, h * 0.015]);
  ctx.strokeStyle = LINE_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center circle
  ctx.strokeStyle = LINE_COLOR;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, h * 0.08, 0, Math.PI * 2);
  ctx.stroke();

  // Paddles
  drawPaddle(ctx, w, h, PADDLE_X_LEFT, state.paddles.left);
  drawPaddle(ctx, w, h, PADDLE_X_RIGHT, state.paddles.right);

  // Ball
  if (state.phase === "playing") {
    drawBall(ctx, w, h, state.ball.x, state.ball.y);
  }
}

function drawPaddle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  normX: number,
  normY: number
): void {
  const x = normX * w - (PADDLE_WIDTH * w) / 2;
  const y = normY * h - (PADDLE_HEIGHT * h) / 2;
  const pw = PADDLE_WIDTH * w;
  const ph = PADDLE_HEIGHT * h;
  const radius = pw / 2;

  ctx.fillStyle = PADDLE_COLOR;
  ctx.beginPath();
  ctx.roundRect(x, y, pw, ph, radius);
  ctx.fill();
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  normX: number,
  normY: number
): void {
  const x = normX * w;
  const y = normY * h;
  const r = BALL_RADIUS * Math.min(w, h);

  // Glow — radial gradient instead of shadowBlur (much cheaper on mobile)
  const glowR = r * 3;
  const grad = ctx.createRadialGradient(x, y, r * 0.5, x, y, glowR);
  grad.addColorStop(0, BALL_GLOW);
  grad.addColorStop(1, "transparent");
  ctx.fillStyle = grad;
  ctx.fillRect(x - glowR, y - glowR, glowR * 2, glowR * 2);

  // Ball
  ctx.fillStyle = BALL_COLOR;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
