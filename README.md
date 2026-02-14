# Pong Makan — Settle Where to Eat With Pong

A real-time multiplayer Pong game that decides where your group eats. Two players compete — the loser's assigned restaurant becomes the group's dining destination.

Built for Sunway Pyramid mall restaurants.

## Tech Stack

- **Frontend**: Next.js 16 (App Router), TypeScript, HTML5 Canvas
- **Backend**: Node.js WebSocket server (`ws` library)
- **Audio**: Web Audio API (procedural sound effects)
- **Data**: 252 Sunway Pyramid restaurants

## Quick Start

### Prerequisites

- Node.js 18+
- npm

### Install

```bash
npm install
```

### Run

Start both the Next.js frontend and WebSocket game server:

```bash
npm run dev:all
```

Or start them separately:

```bash
# Terminal 1 — WebSocket game server (port 3001)
npm run server

# Terminal 2 — Next.js frontend (port 3000)
npm run dev
```

### Play

1. Open [http://localhost:3000](http://localhost:3000)
2. Click **Create Game** — you'll get a 4-character room code
3. Open a second browser tab (or send the code to a friend)
4. Enter the room code and click **Join**
5. Both players hit **Ready**
6. Play Pong — first to 5 wins
7. The loser's restaurant is revealed

## Project Structure

```
├── server/
│   ├── index.ts          # WebSocket server, room management
│   ├── room.ts           # Room lifecycle, game coordination
│   └── game.ts           # Pong physics, collision, scoring
├── src/
│   ├── app/
│   │   ├── page.tsx      # Landing page (create/join)
│   │   ├── lobby/[code]/ # Lobby (ready state, countdown)
│   │   └── game/[code]/  # Game + end screen
│   ├── components/
│   │   ├── GameCanvas.tsx # Canvas rendering + input
│   │   └── EndScreen.tsx  # Restaurant reveal
│   ├── lib/
│   │   ├── types.ts      # Shared types (client + server)
│   │   ├── socket.ts     # WebSocket client wrapper
│   │   ├── renderer.ts   # Canvas drawing
│   │   └── audio.ts      # Procedural sound effects
│   └── data/
│       └── restaurants.json
├── package.json
└── next.config.ts
```

## How It Works

- **Server-authoritative**: The server runs the game physics at 60Hz. Clients send paddle positions and receive state updates.
- **Room-based**: Each game session has a unique 4-character code. Max 2 players per room.
- **Restaurant assignment**: Two random restaurants are assigned when a room is created. The loser's restaurant is selected.
- **Mobile support**: Touch controls on mobile, mouse on desktop. Responsive canvas scaling.

## Dependencies

| Package | Purpose |
|---------|---------|
| `next` | React framework, routing, SSR |
| `react` / `react-dom` | UI rendering |
| `ws` | WebSocket server |
| `concurrently` | Run frontend + server together |
| `tsx` | Run TypeScript server directly |
| `typescript` | Type checking |
