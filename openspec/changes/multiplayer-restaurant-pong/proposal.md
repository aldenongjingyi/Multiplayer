## Why

Groups at malls waste significant time debating where to eat. The existing MakanWheel project ecosystem already has restaurant data (Sunway Pyramid) and a local-multiplayer game architecture, but no mechanism that turns competitive play into a binding restaurant decision. A real-time networked Pong game — where losing determines the restaurant — transforms indecision into a ritual: competition creates investment, loss creates acceptance, and the reveal creates commitment.

## What Changes

- **New standalone project**: A production-level, browser-based multiplayer Pong game built from scratch in this directory
- **Real-time online multiplayer**: Server-authoritative Pong over WebSockets — two players on separate devices, not local-only
- **Room-based matchmaking**: Create/join game sessions via room codes, max 2 players per room
- **Restaurant assignment**: Each player's side is linked to a randomly-assigned restaurant from the JSON dataset; the loser's restaurant is selected
- **Restaurant reveal**: Dramatic end-screen revealing the chosen restaurant with name, logo, and metadata
- **Mobile-first controls**: Touch controls for paddles on mobile, mouse/keyboard on desktop
- **Responsive canvas**: Game scales correctly across screen sizes without layout breakage
- **Procedural audio**: Subtle sound effects for ball hits, scoring, and the restaurant reveal
- **Full game flow**: Landing page → lobby (with ready state + countdown) → gameplay → animated restaurant reveal → play again

## Capabilities

### New Capabilities
- `game-engine`: Core Pong physics — ball movement, paddle control, collision detection, scoring, and win conditions. Server-authoritative simulation running at 60 fps tick rate with deterministic state updates.
- `networking`: WebSocket-based real-time multiplayer — room creation/joining, input transmission, server-authoritative state broadcast, disconnect handling, and reconnection grace periods.
- `restaurant-integration`: Loading the restaurant JSON dataset, randomly assigning two restaurants per game session, mapping player sides to restaurants, and determining the final selection based on the loser.
- `game-flow`: The full user journey — landing page (create/join), lobby (player presence, ready state, countdown), gameplay HUD (score, minimal UI), and end screen (dramatic restaurant reveal with play-again option).
- `mobile-support`: Touch-based paddle controls, responsive canvas scaling, and layout adaptations ensuring the game is fully playable on mobile browsers.

### Modified Capabilities
_(none — no existing specs)_

## Impact

- **New server dependency**: Requires a Node.js backend process for WebSocket game server (room management, authoritative physics, state sync)
- **Restaurant data**: Depends on the existing `datas.json` from the FoodNinja sibling project (will be copied or referenced)
- **Stack decision required**: Implementation must choose between vanilla HTML/JS + Node or Next.js — design phase will justify the choice based on real-time multiplayer needs, mobile compat, and maintainability
- **External assets**: Restaurant logos/images are hosted on `sunwaymalls.indoorcms.com` — requires network access at runtime
- **No breaking changes**: Entirely new standalone project; does not modify existing MakanWheel projects
