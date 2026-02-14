import type { GameState, GamePhase, PlayerSide } from "../src/lib/types.js";

// ── Constants ──
const BALL_RADIUS = 0.012;
const PADDLE_HEIGHT = 0.15;
const PADDLE_WIDTH = 0.015;
const PADDLE_X_LEFT = 0.04;
const PADDLE_X_RIGHT = 1 - 0.04;
const BASE_BALL_SPEED = 0.6;
const MAX_BALL_SPEED = 2.0;
const SPEED_INCREMENT = 0.06;
const RALLY_SPEED_BUMP = 0.08; // each rally starts faster than the last
const WIN_SCORE = 5;
const RESET_PAUSE_TICKS = 60; // 1 second at 60Hz

export { PADDLE_HEIGHT, WIN_SCORE };

export function createGameState(): GameState {
  return {
    phase: "waiting",
    ball: { x: 0.5, y: 0.5, vx: 0, vy: 0 },
    paddles: { left: 0.5, right: 0.5 },
    score: { left: 0, right: 0 },
    rallyCount: 0,
  };
}

let resetPauseCounter = 0;

function rallySpeed(state: GameState): number {
  return Math.min(BASE_BALL_SPEED + state.rallyCount * RALLY_SPEED_BUMP, MAX_BALL_SPEED);
}

export function launchBall(state: GameState, towardSide: PlayerSide): void {
  state.ball.x = 0.5;
  state.ball.y = 0.5;
  const speed = rallySpeed(state);
  const angle = (Math.random() - 0.5) * (Math.PI / 3); // -60° to +60°
  const dir = towardSide === "left" ? -1 : 1;
  state.ball.vx = Math.cos(angle) * speed * dir;
  state.ball.vy = Math.sin(angle) * speed;
  resetPauseCounter = 0;
}

export function tick(state: GameState): {
  scored?: PlayerSide;
  paddleHit?: PlayerSide;
  wallBounce?: boolean;
} {
  if (state.phase !== "playing") return {};

  const dt = 1 / 60;
  const events: {
    scored?: PlayerSide;
    paddleHit?: PlayerSide;
    wallBounce?: boolean;
  } = {};

  // Handle reset pause after scoring
  if (resetPauseCounter > 0) {
    resetPauseCounter--;
    return events;
  }

  // Move ball
  state.ball.x += state.ball.vx * dt;
  state.ball.y += state.ball.vy * dt;

  // Wall bounce (top/bottom)
  if (state.ball.y - BALL_RADIUS <= 0) {
    state.ball.y = BALL_RADIUS;
    state.ball.vy = Math.abs(state.ball.vy);
    events.wallBounce = true;
  } else if (state.ball.y + BALL_RADIUS >= 1) {
    state.ball.y = 1 - BALL_RADIUS;
    state.ball.vy = -Math.abs(state.ball.vy);
    events.wallBounce = true;
  }

  // Paddle collision — left
  if (
    state.ball.vx < 0 &&
    state.ball.x - BALL_RADIUS <= PADDLE_X_LEFT + PADDLE_WIDTH &&
    state.ball.x - BALL_RADIUS >= PADDLE_X_LEFT - PADDLE_WIDTH &&
    state.ball.y >= state.paddles.left - PADDLE_HEIGHT / 2 &&
    state.ball.y <= state.paddles.left + PADDLE_HEIGHT / 2
  ) {
    deflectBall(state, "left");
    events.paddleHit = "left";
  }

  // Paddle collision — right
  if (
    state.ball.vx > 0 &&
    state.ball.x + BALL_RADIUS >= PADDLE_X_RIGHT - PADDLE_WIDTH &&
    state.ball.x + BALL_RADIUS <= PADDLE_X_RIGHT + PADDLE_WIDTH &&
    state.ball.y >= state.paddles.right - PADDLE_HEIGHT / 2 &&
    state.ball.y <= state.paddles.right + PADDLE_HEIGHT / 2
  ) {
    deflectBall(state, "right");
    events.paddleHit = "right";
  }

  // Scoring — ball passes left
  if (state.ball.x < -0.05) {
    state.score.right++;
    events.scored = "right";
    if (state.score.right >= WIN_SCORE) {
      state.phase = "finished";
      state.winner = "right";
    } else {
      resetBall(state, "left");
    }
  }

  // Scoring — ball passes right
  if (state.ball.x > 1.05) {
    state.score.left++;
    events.scored = "left";
    if (state.score.left >= WIN_SCORE) {
      state.phase = "finished";
      state.winner = "left";
    } else {
      resetBall(state, "right");
    }
  }

  return events;
}

function deflectBall(state: GameState, side: PlayerSide): void {
  const paddleY = state.paddles[side];
  const relativeHit = (state.ball.y - paddleY) / (PADDLE_HEIGHT / 2);
  const angle = relativeHit * (Math.PI / 3); // max ±60°

  const currentSpeed = Math.sqrt(
    state.ball.vx * state.ball.vx + state.ball.vy * state.ball.vy
  );
  const newSpeed = Math.min(currentSpeed + SPEED_INCREMENT, MAX_BALL_SPEED);
  const dir = side === "left" ? 1 : -1;

  state.ball.vx = Math.cos(angle) * newSpeed * dir;
  state.ball.vy = Math.sin(angle) * newSpeed;

  // Push ball out of paddle zone to prevent double collision
  if (side === "left") {
    state.ball.x = PADDLE_X_LEFT + PADDLE_WIDTH + BALL_RADIUS;
  } else {
    state.ball.x = PADDLE_X_RIGHT - PADDLE_WIDTH - BALL_RADIUS;
  }
}

function resetBall(state: GameState, towardSide: PlayerSide): void {
  state.rallyCount++;
  state.ball.x = 0.5;
  state.ball.y = 0.5;
  state.ball.vx = 0;
  state.ball.vy = 0;
  resetPauseCounter = RESET_PAUSE_TICKS;

  // After pause, launch with progressive speed
  setTimeout(() => {
    if (state.phase === "playing") {
      const speed = rallySpeed(state);
      const angle = (Math.random() - 0.5) * (Math.PI / 3);
      const dir = towardSide === "left" ? -1 : 1;
      state.ball.vx = Math.cos(angle) * speed * dir;
      state.ball.vy = Math.sin(angle) * speed;
    }
  }, (RESET_PAUSE_TICKS / 60) * 1000);
}

export function setPaddleY(
  state: GameState,
  side: PlayerSide,
  y: number
): void {
  const clamped = Math.max(PADDLE_HEIGHT / 2, Math.min(1 - PADDLE_HEIGHT / 2, y));
  state.paddles[side] = clamped;
}
