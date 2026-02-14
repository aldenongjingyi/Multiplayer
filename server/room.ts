import type { WebSocket } from "ws";
import type {
  Restaurant,
  PlayerSide,
  SelectionMode,
  ServerMessage,
  GameState,
} from "../src/lib/types.js";
import {
  createGameState,
  launchBall,
  tick,
  setPaddleY,
  WIN_SCORE,
} from "./game.js";

interface Player {
  ws: WebSocket;
  side: PlayerSide;
  ready: boolean;
  selectedRestaurant: Restaurant | null;
}

export class Room {
  code: string;
  players: Map<WebSocket, Player> = new Map();
  state: GameState;
  tickInterval: ReturnType<typeof setInterval> | null = null;
  destroyTimeout: ReturnType<typeof setTimeout> | null = null;
  rematchVotes: Set<WebSocket> = new Set();

  // Selection state
  selectionMode: SelectionMode | null = null;
  draftPool: Restaurant[] = [];
  draftBanned: Set<number> = new Set();
  draftTurn: { action: "ban" | "pick"; side: PlayerSide } | null = null;
  private restaurantById: Map<number, Restaurant>;

  private allRestaurants: Restaurant[];

  constructor(code: string, allRestaurants: Restaurant[]) {
    this.code = code;
    this.allRestaurants = allRestaurants;
    this.restaurantById = new Map(allRestaurants.map((r) => [r.id, r]));
    this.state = createGameState();
  }

  get playerCount(): number {
    return this.players.size;
  }

  addPlayer(ws: WebSocket): PlayerSide | null {
    if (this.players.size >= 2) return null;
    const side: PlayerSide = this.players.size === 0 ? "left" : "right";
    this.players.set(ws, { ws, side, ready: false, selectedRestaurant: null });

    if (this.destroyTimeout) {
      clearTimeout(this.destroyTimeout);
      this.destroyTimeout = null;
    }

    return side;
  }

  removePlayer(ws: WebSocket): void {
    const player = this.players.get(ws);
    if (!player) return;
    this.players.delete(ws);
    this.rematchVotes.delete(ws);

    if (this.state.phase === "playing") {
      this.state.phase = "finished";
      const winner: PlayerSide = player.side === "left" ? "right" : "left";
      this.state.winner = winner;
      this.stopTick();

      const winnerPlayer = this.getPlayerBySide(winner);
      const loserRestaurant = player.selectedRestaurant;
      const winnerRestaurant = winnerPlayer?.selectedRestaurant;

      if (loserRestaurant && winnerRestaurant) {
        this.broadcast({
          type: "game_over",
          winner,
          loserRestaurant,
          winnerRestaurant,
        });
      }
    } else {
      this.broadcast({ type: "opponent_disconnected" });
    }
  }

  selectMode(ws: WebSocket, mode: SelectionMode): void {
    const player = this.players.get(ws);
    if (!player || player.side !== "left") return; // only creator
    if (this.selectionMode !== null) return; // already selected
    if (this.players.size < 2) return;

    this.selectionMode = mode;
    this.state.phase = "selecting";

    this.broadcast({ type: "mode_selected", mode });

    if (mode === "basic") {
      // Send full restaurant list to both players
      this.broadcast({
        type: "restaurant_list",
        restaurants: this.allRestaurants,
      });
    } else {
      // Draft mode: pick 6 random restaurants
      const shuffled = [...this.allRestaurants].sort(() => Math.random() - 0.5);
      this.draftPool = shuffled.slice(0, 5);
      this.draftBanned.clear();

      this.broadcast({ type: "draft_pool", restaurants: this.draftPool });
      // Left player bans first
      this.draftTurn = { action: "ban", side: "left" };
      this.broadcast({ type: "draft_turn", action: "ban", side: "left" });
    }
  }

  selectRestaurant(ws: WebSocket, restaurantId: number): void {
    if (this.selectionMode !== "basic") return;
    const player = this.players.get(ws);
    if (!player) return;
    if (player.selectedRestaurant) return; // already locked

    const restaurant = this.restaurantById.get(restaurantId);
    if (!restaurant) return;

    player.selectedRestaurant = restaurant;
    this.broadcast({ type: "restaurant_locked", side: player.side });

    // Check if both locked
    const allLocked = [...this.players.values()].every(
      (p) => p.selectedRestaurant !== null
    );
    if (allLocked) {
      this.state.phase = "waiting"; // ready phase
    }
  }

  handleDraftAction(ws: WebSocket, restaurantId: number): void {
    if (this.selectionMode !== "draft") return;
    if (!this.draftTurn) return;

    const player = this.players.get(ws);
    if (!player) return;
    if (player.side !== this.draftTurn.side) return; // not your turn

    // Validate restaurant is in pool and not banned/picked
    const inPool = this.draftPool.some((r) => r.id === restaurantId);
    if (!inPool) return;
    if (this.draftBanned.has(restaurantId)) return;
    // Check not already picked by someone
    for (const p of this.players.values()) {
      if (p.selectedRestaurant?.id === restaurantId) return;
    }

    const { action, side } = this.draftTurn;

    if (action === "ban") {
      this.draftBanned.add(restaurantId);
      this.broadcast({
        type: "draft_update",
        action: "ban",
        restaurantId,
        side,
      });

      // Advance turn — 1 ban each, then pick phase
      const remaining = this.draftPool.length - this.draftBanned.size;
      if (remaining <= 3) {
        // Banning done → pick phase, left picks first
        this.draftTurn = { action: "pick", side: "left" };
        this.broadcast({ type: "draft_turn", action: "pick", side: "left" });
      } else {
        // Next player bans
        const nextSide: PlayerSide = side === "left" ? "right" : "left";
        this.draftTurn = { action: "ban", side: nextSide };
        this.broadcast({ type: "draft_turn", action: "ban", side: nextSide });
      }
    } else {
      // Pick
      const restaurant = this.restaurantById.get(restaurantId);
      if (!restaurant) return;
      player.selectedRestaurant = restaurant;
      this.broadcast({
        type: "draft_update",
        action: "pick",
        restaurantId,
        side,
      });

      if (side === "left") {
        // Right picks next
        this.draftTurn = { action: "pick", side: "right" };
        this.broadcast({ type: "draft_turn", action: "pick", side: "right" });
      } else {
        // Both picked → done
        this.draftTurn = null;
        this.state.phase = "waiting"; // ready phase
      }
    }
  }

  setReady(ws: WebSocket): void {
    const player = this.players.get(ws);
    if (!player) return;
    if (!player.selectedRestaurant) return; // must have selected
    player.ready = true;

    const allReady =
      this.players.size === 2 &&
      [...this.players.values()].every((p) => p.ready);

    if (allReady) {
      this.startCountdown();
    }
  }

  handleInput(ws: WebSocket, paddleY: number): void {
    if (this.state.phase !== "playing") return;
    const player = this.players.get(ws);
    if (!player) return;
    const clamped = Math.max(0, Math.min(1, paddleY));
    setPaddleY(this.state, player.side, clamped);
  }

  handleRematch(ws: WebSocket): void {
    this.rematchVotes.add(ws);

    if (this.rematchVotes.size < this.players.size) {
      this.broadcastExcept(ws, { type: "waiting_rematch" });
      return;
    }

    // Both want rematch — reset everything
    this.rematchVotes.clear();
    this.selectionMode = null;
    this.draftPool = [];
    this.draftBanned.clear();
    this.draftTurn = null;
    this.state = createGameState();
    for (const player of this.players.values()) {
      player.ready = false;
      player.selectedRestaurant = null;
    }
    // Notify both players they're back in lobby
    for (const player of this.players.values()) {
      this.send(player.ws, {
        type: "player_joined",
        playerId: player.side,
      });
    }
  }

  private startCountdown(): void {
    this.state.phase = "countdown";

    // Send stakes reveal before countdown
    const leftPlayer = this.getPlayerBySide("left");
    const rightPlayer = this.getPlayerBySide("right");
    if (leftPlayer?.selectedRestaurant && rightPlayer?.selectedRestaurant) {
      this.broadcast({
        type: "stakes_reveal",
        left: leftPlayer.selectedRestaurant,
        right: rightPlayer.selectedRestaurant,
      });
    }

    let count = 3;
    const interval = setInterval(() => {
      this.broadcast({ type: "countdown", seconds: count });
      count--;

      if (count < 0) {
        clearInterval(interval);
        this.startGame();
      }
    }, 1000);
  }

  private broadcastTick = 0;

  private startGame(): void {
    this.state.phase = "playing";
    this.broadcastTick = 0;
    const startingSide: PlayerSide =
      Math.random() < 0.5 ? "left" : "right";
    launchBall(this.state, startingSide);

    this.tickInterval = setInterval(() => {
      const events = tick(this.state);

      // Broadcast state at 30Hz (every other tick) to reduce client load
      this.broadcastTick++;
      if (this.broadcastTick % 2 === 0) {
        this.broadcast({ type: "game_state", state: this.state });
      }

      if (events.scored) {
        this.broadcast({
          type: "score",
          left: this.state.score.left,
          right: this.state.score.right,
        });
      }

      if (this.state.phase === "finished" && this.state.winner) {
        this.stopTick();
        const loserSide: PlayerSide =
          this.state.winner === "left" ? "right" : "left";
        const loserPlayer = this.getPlayerBySide(loserSide);
        const winnerPlayer = this.getPlayerBySide(this.state.winner);

        const loserRestaurant = loserPlayer?.selectedRestaurant;
        const winnerRestaurant = winnerPlayer?.selectedRestaurant;

        if (loserRestaurant && winnerRestaurant) {
          this.broadcast({
            type: "game_over",
            winner: this.state.winner,
            loserRestaurant,
            winnerRestaurant,
          });
        }
      }
    }, 1000 / 60);
  }

  private getPlayerBySide(side: PlayerSide): Player | undefined {
    for (const player of this.players.values()) {
      if (player.side === side) return player;
    }
    return undefined;
  }

  private stopTick(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }

  private broadcast(msg: ServerMessage): void {
    const data = JSON.stringify(msg);
    for (const player of this.players.values()) {
      if (player.ws.readyState === player.ws.OPEN) {
        player.ws.send(data);
      }
    }
  }

  private broadcastExcept(exclude: WebSocket, msg: ServerMessage): void {
    const data = JSON.stringify(msg);
    for (const player of this.players.values()) {
      if (player.ws !== exclude && player.ws.readyState === player.ws.OPEN) {
        player.ws.send(data);
      }
    }
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  destroy(): void {
    this.stopTick();
    for (const player of this.players.values()) {
      player.ws.close();
    }
    this.players.clear();
  }
}
