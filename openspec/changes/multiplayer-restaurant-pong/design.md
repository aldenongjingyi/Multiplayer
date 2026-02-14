## Context

The MakanWheel ecosystem includes restaurant data for Sunway Pyramid (`datas.json` — ~200 restaurants with id, name, logo URL, level, and image URL) and an existing local-multiplayer game architecture (fighting game built with React/Canvas). This project builds a new standalone game — real-time networked Pong — that uses that restaurant data to resolve dining indecision.

The existing architecture doc describes a local-only, single-state-object model using React refs and `requestAnimationFrame`. The new project must evolve this to online multiplayer with server authority, which fundamentally changes the synchronization model from shared-screen to client-server over WebSockets.

## Goals / Non-Goals

**Goals:**
- Ship a production-polished, real-time 2-player Pong game playable on separate devices
- Server-authoritative physics that prevents cheating and ensures consistency
- Seamless mobile experience with touch controls
- Dramatic restaurant reveal that makes the outcome feel meaningful
- Clean, maintainable codebase with clear separation of concerns

**Non-Goals:**
- Persistent user accounts or authentication
- Matchmaking beyond room codes (no rating system, no auto-match)
- Spectator mode (deferred — not required for MVP)
- Offline/local multiplayer mode (the existing ecosystem already covers local play)
- Database or persistent storage — everything is in-memory per session
- PWA or native app — browser-only

## Decisions

### 1. Stack: Next.js (App Router) over Vanilla HTML/JS

**Choice**: Next.js with a custom WebSocket server

**Rationale**:
- Next.js provides file-based routing for the multi-page flow (landing → lobby → game → result) without manual router setup
- Server-side rendering for the landing page improves initial load and SEO
- The App Router's layout system cleanly separates shared UI (header, styles) from page-specific content
- TypeScript support out of the box — critical for shared types between client and server (game state, messages, inputs)
- Static asset serving and image optimization built in
- The existing architecture doc already uses TypeScript and React patterns — Next.js is a natural continuation

**Alternatives considered**:
- *Vanilla HTML/JS + Express*: Simpler, no framework overhead. Rejected because managing multi-page routing, shared types, and build tooling manually adds complexity that Next.js solves for free. The game canvas itself is vanilla Canvas API regardless of framework.
- *Vite + React + Express*: Lighter than Next.js but requires separate server config. Next.js collapses this into one project.

### 2. WebSocket Server: Standalone Node.js process using `ws`

**Choice**: A separate Node.js server process running `ws` (not Socket.IO), started alongside `next dev`

**Rationale**:
- Next.js API routes are request-response (HTTP) — they cannot hold persistent WebSocket connections
- A standalone `ws` server on a separate port (e.g., 3001) keeps the game server cleanly separated from the Next.js web server
- `ws` is minimal, fast, and has no unnecessary abstractions — we need raw binary-capable WebSocket communication for low latency
- The server runs the authoritative game loop, so it must be a long-lived process, not a serverless function

**Alternatives considered**:
- *Socket.IO*: Higher-level with auto-reconnect, rooms, namespaces. Rejected because: (a) adds ~40KB client bundle, (b) its abstraction layer adds latency, (c) we only need basic WebSocket with our own thin message protocol. Socket.IO solves problems we don't have (fallback to polling, broadcast to thousands).
- *Next.js custom server*: Embedding WS into a custom `server.js` that also runs Next. Rejected to keep concerns separate — the game server should be independently restartable without restarting the frontend.

### 3. Game Physics: Server-Authoritative with Client-Side Prediction

**Choice**: Server runs the simulation at a fixed 60Hz tick rate. Clients send inputs and render interpolated state.

**Architecture**:
```
Client A                    Server                    Client B
   |                          |                          |
   |-- input (paddleY) ------>|                          |
   |                          |-- tick (state) --------->|
   |<-------- tick (state) ---|                          |
   |                          |<-- input (paddleY) ------|
```

- **Server tick loop**: Runs at 60Hz via `setInterval(tick, 1000/60)`. Each tick: apply buffered inputs → update ball position → check collisions → check score → broadcast state.
- **Client rendering**: Runs at display refresh rate via `requestAnimationFrame`. Interpolates between the two most recent server states for smooth visuals.
- **Input transmission**: Clients send paddle position (normalized 0–1 Y coordinate) on every local frame. Server buffers the latest input per player.
- **No client-side prediction for ball**: The ball is fully server-controlled. Only the local player's paddle is immediately responsive (client moves it locally, server confirms).

**Rationale**:
- Pong is simple enough that 60Hz server ticks provide smooth gameplay without client prediction of ball physics
- Server authority eliminates position disagreements and cheating
- Interpolation smooths over network jitter without prediction/reconciliation complexity

### 4. Message Protocol: JSON over WebSocket text frames

**Choice**: Typed JSON messages with a `type` discriminator field

```typescript
// Client → Server
type ClientMessage =
  | { type: "create_room" }
  | { type: "join_room"; roomCode: string }
  | { type: "player_ready" }
  | { type: "input"; paddleY: number }

// Server → Client
type ServerMessage =
  | { type: "room_created"; roomCode: string; playerId: "left" | "right" }
  | { type: "player_joined"; playerId: "left" | "right" }
  | { type: "countdown"; seconds: number }
  | { type: "game_state"; state: GameState }
  | { type: "score"; left: number; right: number }
  | { type: "game_over"; winner: "left" | "right"; restaurant: Restaurant }
  | { type: "opponent_disconnected" }
  | { type: "error"; message: string }
```

**Rationale**:
- JSON is human-readable for debugging, TypeScript's discriminated unions give compile-time safety
- Pong state is small (~200 bytes per tick) — binary encoding would save <100 bytes, not worth the complexity
- Text frames are easier to inspect in browser DevTools

### 5. Room System: 4-Character Alphanumeric Codes

**Choice**: Server generates short uppercase room codes (e.g., `A7K2`). Rooms stored in an in-memory `Map<string, GameRoom>`.

- Max 2 players per room, enforced server-side
- Room auto-destroyed 30 seconds after both players disconnect
- Room code collision handled by regeneration (with 36^4 = 1.6M possible codes, collisions are negligible at expected scale)

### 6. Restaurant Assignment: Seeded Random at Room Creation

**Choice**: When a room is created, the server randomly selects 2 restaurants from the dataset and assigns one to each side (left/right). The assignment is stored in the room state and revealed only at game end.

- Restaurant data loaded once at server startup from a bundled JSON file (copied from `datas.json`)
- Selection uses `Math.random()` — no need for seeded RNG since rooms are ephemeral and non-replayable
- The loser's assigned restaurant becomes the group's decision

### 7. Rendering: HTML5 Canvas with Overlay DOM

**Choice**: Game field rendered on a `<canvas>` element. UI overlays (scores, lobby, end screen) rendered as positioned DOM elements on top.

**Rationale**:
- Canvas gives pixel-perfect control for ball, paddles, and visual effects (glow, particles)
- DOM overlays are easier to style, animate, and make responsive than canvas-drawn text/buttons
- This hybrid approach is standard for browser games

### 8. Mobile Input: Touch Y-Position Mapping

**Choice**: On touch devices, the player's paddle follows the Y-position of their touch on the game area. No virtual buttons or joysticks.

- `touchmove` event → normalize Y position relative to canvas → send as paddle input
- Same coordinate space as mouse input on desktop
- Works in both portrait and landscape

## Risks / Trade-offs

- **WebSocket port exposure** → The game server runs on a separate port (3001). In production, a reverse proxy (nginx, Caddy) should route `/ws` to the game server. For local dev, direct port access works fine.

- **No reconnection recovery** → If a player disconnects mid-game, the opponent wins by default. Implementing reconnection with state replay adds significant complexity. → Mitigation: Games are short (1–2 minutes). Accept the limitation for MVP.

- **External image hosting** → Restaurant logos depend on `sunwaymalls.indoorcms.com`. If that CDN is slow or down, the reveal screen degrades. → Mitigation: Show restaurant name immediately, load image asynchronously with a fallback placeholder.

- **Server memory for rooms** → All room state is in-memory with no persistence. Server restart kills all active games. → Mitigation: Acceptable for MVP. Games are ephemeral. Add Redis-backed state if scaling is needed later.

- **60Hz tick rate cost** → Each active room runs a 60Hz interval. At 100 concurrent rooms, that's 6,000 ticks/second. → Mitigation: Pong tick logic is trivial (<0.1ms per tick). This won't be a bottleneck at expected scale (<10 concurrent rooms).

- **Canvas scaling on varied devices** → Very small screens (older phones) may make the ball hard to track. → Mitigation: Enforce a minimum logical resolution and scale proportionally. Ball and paddle sizes are percentage-based, not pixel-based.

## File Structure

```
/
├── server/
│   ├── index.ts              # WebSocket server entry, room management
│   ├── game.ts               # Game simulation (physics, collisions, scoring)
│   ├── room.ts               # Room lifecycle, player management
│   └── types.ts              # Shared server types
├── src/
│   ├── app/
│   │   ├── layout.tsx        # Root layout, fonts, global styles
│   │   ├── page.tsx          # Landing page (create/join)
│   │   ├── lobby/[code]/
│   │   │   └── page.tsx      # Lobby waiting room
│   │   └── game/[code]/
│   │       └── page.tsx      # Game + result screen
│   ├── components/
│   │   ├── GameCanvas.tsx    # Canvas rendering + input handling
│   │   ├── Lobby.tsx         # Player list, ready state, countdown
│   │   ├── EndScreen.tsx     # Restaurant reveal animation
│   │   └── UI elements...
│   ├── lib/
│   │   ├── socket.ts         # WebSocket client wrapper
│   │   ├── renderer.ts       # Canvas drawing functions
│   │   ├── audio.ts          # Web Audio API sound effects
│   │   └── types.ts          # Shared client/server types
│   └── data/
│       └── restaurants.json  # Copied from datas.json
├── package.json
├── tsconfig.json
└── next.config.js
```

## Open Questions

- **Score limit**: Best of 5? First to 7? First to 11? Needs playtesting — start with first to 5.
- **Ball speed escalation**: Should the ball speed up after each rally or each point? Start with per-rally acceleration, capped at a max speed.
- **Sound effects scope**: Procedural (Web Audio API oscillators, like the existing architecture) or pre-recorded samples? Start with procedural to avoid asset management.
