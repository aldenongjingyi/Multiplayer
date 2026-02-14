import { WebSocketServer, WebSocket } from "ws";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import type { ClientMessage, Restaurant, ServerMessage } from "../src/lib/types.js";
import { Room } from "./room.js";
import { spawnBot } from "./bot.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ── Load restaurant data ──
const dataPath = resolve(__dirname, "../src/data/restaurants.json");
let restaurants: Restaurant[];
try {
  const raw = readFileSync(dataPath, "utf-8");
  restaurants = JSON.parse(raw);
  if (!Array.isArray(restaurants) || restaurants.length < 2) {
    throw new Error("Need at least 2 restaurants");
  }
  console.log(`Loaded ${restaurants.length} restaurants`);
} catch (err) {
  console.error("Failed to load restaurant data:", err);
  process.exit(1);
}

// ── Room management ──
const rooms = new Map<string, Room>();
const playerRooms = new Map<WebSocket, Room>();

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars
  let code: string;
  do {
    code = Array.from({ length: 4 }, () =>
      chars[Math.floor(Math.random() * chars.length)]
    ).join("");
  } while (rooms.has(code));
  return code;
}

function destroyRoom(code: string): void {
  const room = rooms.get(code);
  if (!room) return;
  room.destroy();
  for (const [ws, r] of playerRooms) {
    if (r === room) playerRooms.delete(ws);
  }
  rooms.delete(code);
  console.log(`Room ${code} destroyed`);
}

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

// ── WebSocket server ──
const PORT = parseInt(process.env.WS_PORT || "3001", 10);
const wss = new WebSocketServer({ port: PORT });

console.log(`WebSocket server listening on ws://localhost:${PORT}`);

wss.on("connection", (ws: WebSocket) => {
  ws.on("message", (raw: Buffer) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw.toString());
      if (!msg || typeof msg.type !== "string") {
        return;
      }
    } catch {
      return; // ignore malformed messages
    }

    switch (msg.type) {
      case "create_room": {
        const code = generateRoomCode();
        const room = new Room(code, restaurants);
        rooms.set(code, room);

        const side = room.addPlayer(ws);
        if (!side) return;
        playerRooms.set(ws, room);

        send(ws, { type: "room_created", roomCode: code, playerId: side });
        console.log(`Room ${code} created`);
        break;
      }

      case "join_room": {
        const code = msg.roomCode?.toUpperCase();
        if (!code) {
          send(ws, { type: "error", message: "Room code required" });
          return;
        }
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: "error", message: "Room not found" });
          return;
        }
        if (room.playerCount >= 2) {
          send(ws, { type: "error", message: "Room is full" });
          return;
        }

        const side = room.addPlayer(ws);
        if (!side) {
          send(ws, { type: "error", message: "Room is full" });
          return;
        }
        playerRooms.set(ws, room);

        send(ws, { type: "room_created", roomCode: code, playerId: side });
        // Notify both players
        for (const player of room.players.values()) {
          send(player.ws, { type: "player_joined", playerId: side });
        }
        console.log(`Player joined room ${code} as ${side}`);
        break;
      }

      case "add_bot": {
        const room = playerRooms.get(ws);
        if (!room) return;
        if (room.playerCount >= 2) return; // already full
        spawnBot(PORT, room.code);
        console.log(`Bot spawned in room ${room.code}`);
        break;
      }

      case "select_mode": {
        const room = playerRooms.get(ws);
        if (!room) return;
        if (msg.mode !== "basic" && msg.mode !== "draft") return;
        room.selectMode(ws, msg.mode);
        break;
      }

      case "select_restaurant": {
        const room = playerRooms.get(ws);
        if (!room) return;
        if (typeof msg.restaurantId !== "number") return;
        room.selectRestaurant(ws, msg.restaurantId);
        break;
      }

      case "draft_action": {
        const room = playerRooms.get(ws);
        if (!room) return;
        if (typeof msg.restaurantId !== "number") return;
        room.handleDraftAction(ws, msg.restaurantId);
        break;
      }

      case "player_ready": {
        const room = playerRooms.get(ws);
        if (!room) return;
        room.setReady(ws);
        break;
      }

      case "input": {
        const room = playerRooms.get(ws);
        if (!room) return;
        const paddleY =
          typeof msg.paddleY === "number"
            ? Math.max(0, Math.min(1, msg.paddleY))
            : 0.5;
        room.handleInput(ws, paddleY);
        break;
      }

      case "rematch": {
        const room = playerRooms.get(ws);
        if (!room) return;
        room.handleRematch(ws);
        break;
      }
    }
  });

  ws.on("close", () => {
    const room = playerRooms.get(ws);
    if (!room) return;

    room.removePlayer(ws);
    playerRooms.delete(ws);

    if (room.playerCount === 0) {
      // Delayed destroy
      room.destroyTimeout = setTimeout(() => {
        destroyRoom(room.code);
      }, 30_000);
    }
  });

  ws.on("error", () => {
    ws.close();
  });
});
