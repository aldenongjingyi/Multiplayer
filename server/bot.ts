import { WebSocket } from "ws";
import type { ServerMessage, Restaurant, PlayerSide } from "../src/lib/types.js";

const BOT_DELAY = 600;
const PADDLE_LERP = 0.07; // how fast paddle chases target (0-1, lower = smoother)
const REACTION_MS = 80; // slight reaction delay before tracking new ball direction

export function spawnBot(port: number, roomCode: string): WebSocket {
  const bot = new WebSocket(`ws://localhost:${port}`);

  let mySide: PlayerSide = "right";
  let restaurants: Restaurant[] = [];
  let myLocked = false;
  let opponentLocked = false;
  let draftPool: Restaurant[] = [];
  const bannedIds = new Set<number>();
  const pickedIds = new Set<number>();

  // Smooth paddle tracking state
  let paddleY = 0.5;
  let targetY = 0.5;
  let lastBallVx = 0;
  let reacting = false;
  let tickTimer: ReturnType<typeof setInterval> | null = null;

  function botSend(msg: Record<string, unknown>) {
    if (bot.readyState === WebSocket.OPEN) {
      bot.send(JSON.stringify(msg));
    }
  }

  bot.on("open", () => {
    botSend({ type: "join_room", roomCode });
  });

  bot.on("message", (raw) => {
    let msg: ServerMessage;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.type) {
      case "room_created":
        mySide = msg.playerId;
        break;

      case "player_joined":
        // Reset state on rejoin (rematch)
        myLocked = false;
        opponentLocked = false;
        restaurants = [];
        draftPool = [];
        bannedIds.clear();
        pickedIds.clear();
        paddleY = 0.5;
        targetY = 0.5;
        lastBallVx = 0;
        if (tickTimer) {
          clearInterval(tickTimer);
          tickTimer = null;
        }
        break;

      case "restaurant_list":
        restaurants = msg.restaurants;
        setTimeout(() => {
          const pick =
            restaurants[Math.floor(Math.random() * restaurants.length)];
          botSend({ type: "select_restaurant", restaurantId: pick.id });
        }, BOT_DELAY);
        break;

      case "restaurant_locked":
        if (msg.side === mySide) myLocked = true;
        else opponentLocked = true;
        if (myLocked && opponentLocked) {
          setTimeout(() => botSend({ type: "player_ready" }), BOT_DELAY);
        }
        break;

      case "draft_pool":
        draftPool = msg.restaurants;
        bannedIds.clear();
        pickedIds.clear();
        break;

      case "draft_turn":
        if (msg.side === mySide) {
          setTimeout(() => {
            const available = draftPool.filter(
              (r) => !bannedIds.has(r.id) && !pickedIds.has(r.id)
            );
            if (available.length > 0) {
              const pick =
                available[Math.floor(Math.random() * available.length)];
              botSend({ type: "draft_action", restaurantId: pick.id });
            }
          }, BOT_DELAY);
        }
        break;

      case "draft_update":
        if (msg.action === "ban") {
          bannedIds.add(msg.restaurantId);
        } else {
          pickedIds.add(msg.restaurantId);
        }
        // Both picked → ready up
        if (msg.action === "pick" && pickedIds.size >= 2) {
          setTimeout(() => botSend({ type: "player_ready" }), BOT_DELAY);
        }
        break;

      case "game_state": {
        const { phase, ball } = msg.state;
        if (phase === "playing") {
          // Start paddle tick loop if not running
          if (!tickTimer) {
            tickTimer = setInterval(() => {
              // Lerp paddle toward target
              paddleY += (targetY - paddleY) * PADDLE_LERP;
              botSend({ type: "input", paddleY });
            }, 1000 / 60);
          }

          // Detect direction change → brief reaction delay
          const ballApproaching =
            (mySide === "right" && ball.vx > 0) ||
            (mySide === "left" && ball.vx < 0);

          const dirFlipped =
            (ball.vx > 0 && lastBallVx <= 0) ||
            (ball.vx < 0 && lastBallVx >= 0);
          lastBallVx = ball.vx;

          if (dirFlipped && ballApproaching) {
            // Simulate reaction time — hold current target briefly
            reacting = true;
            setTimeout(() => {
              reacting = false;
            }, REACTION_MS);
          }

          if (!reacting && ballApproaching) {
            // Predict where ball will intersect the paddle's x-line
            const paddleX = mySide === "right" ? 0.96 : 0.04;
            const dx = paddleX - ball.x;
            const timeToReach = ball.vx !== 0 ? dx / ball.vx : 0;

            if (timeToReach > 0) {
              // Predict y, accounting for wall bounces
              let predictedY = ball.y + ball.vy * timeToReach;
              // Bounce off walls (0..1 range)
              while (predictedY < 0 || predictedY > 1) {
                if (predictedY < 0) predictedY = -predictedY;
                if (predictedY > 1) predictedY = 2 - predictedY;
              }
              targetY = predictedY;
            }
          } else if (!ballApproaching) {
            // Ball going away — drift toward center
            targetY += (0.5 - targetY) * 0.02;
          }
        } else {
          // Game not playing — stop tick loop
          if (tickTimer) {
            clearInterval(tickTimer);
            tickTimer = null;
          }
          paddleY = 0.5;
          targetY = 0.5;
        }
        break;
      }

      case "waiting_rematch":
        // Human wants rematch, bot agrees
        setTimeout(() => botSend({ type: "rematch" }), BOT_DELAY);
        break;

      case "game_over":
      case "countdown":
      case "stakes_reveal":
      case "score":
      case "mode_selected":
      case "opponent_disconnected":
      case "error":
        break;
    }
  });

  bot.on("close", () => {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  });

  bot.on("error", () => {
    bot.close();
  });

  return bot;
}
