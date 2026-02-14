## 1. Project Setup

- [x] 1.1 Initialize Next.js project with App Router and TypeScript (`npx create-next-app@latest` with TypeScript, ESLint, App Router options)
- [x] 1.2 Install server dependencies: `ws`, `@types/ws`, `tsx` (for running TS server directly)
- [x] 1.3 Copy restaurant data from `../FoodNinja/datas.json` into `src/data/restaurants.json`
- [x] 1.4 Create shared TypeScript types file (`src/lib/types.ts`) defining `ClientMessage`, `ServerMessage`, `GameState`, `Restaurant`, player sides
- [x] 1.5 Set up project scripts in `package.json`: `dev` (Next.js), `server` (WebSocket server), `dev:all` (both concurrently)
- [x] 1.6 Configure global CSS reset and base styles (custom font, color scheme, no default browser styles)

## 2. WebSocket Server — Core

- [x] 2.1 Create `server/index.ts` — WebSocket server entry point listening on port 3001 with connection handling
- [x] 2.2 Create `server/room.ts` — Room class with: 4-char code generation, player slot management (left/right), max 2 enforcement, 30s auto-destroy on empty
- [x] 2.3 Implement `create_room` handler — generate room, assign left player, respond with `room_created`
- [x] 2.4 Implement `join_room` handler — validate code, check capacity, assign right player, broadcast `player_joined`
- [x] 2.5 Implement `player_ready` handler — track ready state per player, trigger countdown when both ready
- [x] 2.6 Implement countdown broadcast — send `countdown` messages at 3, 2, 1 second intervals, then start game
- [x] 2.7 Implement disconnect handling — end game on mid-game disconnect (opponent wins), notify on lobby disconnect, auto-destroy empty rooms
- [x] 2.8 Implement message validation — reject non-JSON, missing `type` field, clamp invalid `paddleY` values

## 3. Game Engine (Server-Side)

- [x] 3.1 Create `server/game.ts` — game state initialization with ball at center, paddles at 0.5, scores at 0
- [x] 3.2 Implement ball physics — linear movement per tick, top/bottom wall bouncing (Y velocity inversion)
- [x] 3.3 Implement paddle collision detection — ball-paddle overlap check, X velocity inversion, angle adjustment based on hit position (center=straight, edge=angled)
- [x] 3.4 Implement scoring — detect ball passing paddle, increment score, reset ball to center with brief pause, launch toward scored-on player
- [x] 3.5 Implement ball speed escalation — increase speed on each paddle hit up to a defined max cap
- [x] 3.6 Implement win condition — game ends when a player reaches 5 points, transition to "finished" state
- [x] 3.7 Implement server tick loop — `setInterval` at 60Hz: read buffered inputs, update ball, check collisions, check score, broadcast `game_state`
- [x] 3.8 Implement `input` message handler — buffer latest `paddleY` per player, apply on next tick

## 4. Restaurant Integration (Server-Side)

- [x] 4.1 Load restaurant JSON at server startup, validate structure, hold in memory
- [x] 4.2 Implement random restaurant pair selection — pick 2 distinct restaurants, assign to left/right sides, store in room state
- [x] 4.3 Include selected restaurant in `game_over` message (full object: id, name, logo, level, image)
- [x] 4.4 Implement rematch logic — re-select 2 new restaurants and reset game state when both players agree to play again

## 5. Client — WebSocket Connection

- [x] 5.1 Create `src/lib/socket.ts` — WebSocket client wrapper with connect, send, onMessage, disconnect, and auto-cleanup
- [x] 5.2 Implement typed message sending/receiving using `ClientMessage` and `ServerMessage` discriminated unions
- [x] 5.3 Handle connection errors and unexpected closures with user-facing feedback

## 6. Client — Landing Page

- [x] 6.1 Create `src/app/page.tsx` — landing page with game title, "Create Game" button, room code input + "Join Game" button
- [x] 6.2 Wire "Create Game" to connect WebSocket, send `create_room`, navigate to `/lobby/[code]` on success
- [x] 6.3 Wire "Join Game" to connect WebSocket, send `join_room`, show inline error on failure, navigate on success
- [x] 6.4 Style landing page — custom typography, gradient or dark background, polished button hover/press states, smooth transitions

## 7. Client — Lobby Screen

- [x] 7.1 Create `src/app/lobby/[code]/page.tsx` — lobby showing room code, two player slots, and ready button
- [x] 7.2 Display room code prominently (large, copyable) for sharing
- [x] 7.3 Show player slot states — "You" (connected), "Waiting for opponent..." (empty), "Ready" (confirmed)
- [x] 7.4 Implement ready button — send `player_ready`, visually update slot
- [x] 7.5 Implement countdown overlay — display 3... 2... 1... GO! and transition to game screen
- [x] 7.6 Handle opponent disconnect in lobby — show notification, keep room open

## 8. Client — Game Canvas and Rendering

- [x] 8.1 Create `src/components/GameCanvas.tsx` — canvas element with responsive sizing (aspect ratio preserved)
- [x] 8.2 Create `src/lib/renderer.ts` — drawing functions for: playing field (center line, borders), ball (circle with subtle glow), paddles (rounded rectangles)
- [x] 8.3 Implement render loop via `requestAnimationFrame` — interpolate between two most recent server states for smooth visuals
- [x] 8.4 Render score display as DOM overlay positioned above the canvas
- [x] 8.5 Add visual effects — subtle glow on ball, brief flash on score, particle effect on paddle hit (optional)

## 9. Client — Input Handling

- [x] 9.1 Implement mouse input — `mousemove` on canvas, normalize Y to [0,1], send as `input` message
- [x] 9.2 Implement touch input — `touchmove`/`touchstart` on canvas, normalize Y to [0,1], send as `input` message, prevent default scroll/zoom
- [x] 9.3 Handle multi-touch — use first touch only, ignore additional touches
- [x] 9.4 Handle mouse leave — keep paddle at last position
- [x] 9.5 Detect input type (touch vs mouse) and apply appropriate handler

## 10. Client — End Screen

- [x] 10.1 Create `src/components/EndScreen.tsx` — overlay displayed on `game_over` message
- [x] 10.2 Display winner/loser messaging — "You won!" vs "You're eating at: [Restaurant Name]"
- [x] 10.3 Implement restaurant reveal animation — delayed dramatic entrance (fade-in + scale-up) for restaurant name and logo
- [x] 10.4 Display restaurant details — name, logo image, floor level
- [x] 10.5 Handle logo image loading — show name immediately, load logo asynchronously with fallback placeholder
- [x] 10.6 Add "Play Again" button — send rematch signal, reset to lobby/countdown state

## 11. Client — Audio

- [x] 11.1 Create `src/lib/audio.ts` — Web Audio API context initialization (lazy, on first user interaction)
- [x] 11.2 Implement procedural sound effects — paddle hit tone, score tone, wall bounce tone
- [x] 11.3 Implement restaurant reveal sound — ascending tone or flourish
- [x] 11.4 Trigger sounds from game state changes (paddle collision, score update, game over)

## 12. Mobile Support and Responsive Layout

- [x] 12.1 Set viewport meta tag (`width=device-width, initial-scale=1`)
- [x] 12.2 Implement responsive canvas scaling — fill available width/height while preserving aspect ratio, re-scale on window resize
- [x] 12.3 Ensure landing page layout works at 320px minimum width — stacked layout, tappable buttons, legible text
- [x] 12.4 Ensure lobby layout works on mobile — room code visible, ready button prominent
- [x] 12.5 Ensure end screen layout works on mobile — restaurant info and play-again button visible without scrolling
- [x] 12.6 Prevent canvas touch from triggering page scroll/zoom during gameplay

## 13. Polish and Integration Testing

- [x] 13.1 Test full flow in two browser tabs: create room → join → ready → play → score → reveal → play again
- [ ] 13.2 Test disconnect scenarios: mid-game disconnect, lobby disconnect, both disconnect
- [ ] 13.3 Test on mobile browser (or responsive dev tools): touch controls, canvas scaling, layout at various sizes
- [ ] 13.4 Verify no console errors, no memory leaks on disconnect/rematch
- [x] 13.5 Write README.md with setup instructions, run instructions, and dependency list
