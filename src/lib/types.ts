// ── Restaurant ──
export interface Restaurant {
  id: number;
  name: string;
  logo: string;
  level: string;
  image: string;
}

// ── Player side ──
export type PlayerSide = "left" | "right";

// ── Selection mode ──
export type SelectionMode = "basic" | "draft";

// ── Game phases ──
export type GamePhase = "waiting" | "selecting" | "countdown" | "playing" | "finished";

// ── Game state broadcast by server each tick ──
export interface GameState {
  phase: GamePhase;
  ball: { x: number; y: number; vx: number; vy: number };
  paddles: { left: number; right: number };
  score: { left: number; right: number };
  rallyCount: number;
  winner?: PlayerSide;
}

// ── Client → Server messages ──
export type ClientMessage =
  | { type: "create_room" }
  | { type: "join_room"; roomCode: string }
  | { type: "select_mode"; mode: SelectionMode }
  | { type: "select_restaurant"; restaurantId: number }
  | { type: "draft_action"; restaurantId: number }
  | { type: "add_bot" }
  | { type: "player_ready" }
  | { type: "input"; paddleY: number }
  | { type: "rematch" };

// ── Server → Client messages ──
export type ServerMessage =
  | { type: "room_created"; roomCode: string; playerId: PlayerSide }
  | { type: "player_joined"; playerId: PlayerSide }
  | { type: "mode_selected"; mode: SelectionMode }
  | { type: "restaurant_list"; restaurants: Restaurant[] }
  | { type: "restaurant_locked"; side: PlayerSide }
  | { type: "draft_pool"; restaurants: Restaurant[] }
  | { type: "draft_turn"; action: "ban" | "pick"; side: PlayerSide }
  | { type: "draft_update"; action: "ban" | "pick"; restaurantId: number; side: PlayerSide }
  | { type: "stakes_reveal"; left: Restaurant; right: Restaurant }
  | { type: "countdown"; seconds: number }
  | { type: "game_state"; state: GameState }
  | { type: "score"; left: number; right: number }
  | {
      type: "game_over";
      winner: PlayerSide;
      loserRestaurant: Restaurant;
      winnerRestaurant: Restaurant;
    }
  | { type: "opponent_disconnected" }
  | { type: "waiting_rematch" }
  | { type: "error"; message: string };
