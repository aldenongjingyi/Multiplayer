# Multiplayer Architecture Documentation

## Overview

This document describes the multiplayer implementation used in this application. The system supports **local multiplayer** (two players on the same device/keyboard) with an optional AI opponent mode. This architecture can be reused for any real-time, two-player game concept.

---

## Game Modes

The system supports two distinct multiplayer modes:

### 1. Bot Mode (`"bot"`)
- **Players**: 1 human player vs 1 AI-controlled opponent
- **Input**: Single player controls both P1 and P2 key bindings
- **Use Case**: Solo play, practice, or single-player experience

### 2. Friend Mode (`"friend"`)
- **Players**: 2 human players sharing the same device
- **Input**: Each player has separate key bindings
- **Use Case**: Local couch co-op, competitive local play

```typescript
export type BattleMode = "bot" | "friend";
```

---

## Input System

### Input Architecture

The input system uses a **frame-based input model** where player inputs are collected each frame and passed to the game state updater.

#### Input Structure

```typescript
export type PlayerInput = {
  block: boolean;           // Held state (e.g., defense, shield)
  pending: ActionType[];    // Queued discrete actions this frame
  isAI?: boolean;          // Flag to enable AI control
};

export type InputFrame = {
  p1: PlayerInput;
  p2: PlayerInput;
};
```

### Key Mapping

Players use separate keyboard zones to avoid conflicts:

```typescript
const KEYMAP = {
  p1: {
    punch: ["KeyA"],
    kick: ["KeyW"],
    block: ["KeyS"],
    ultimate: ["KeyD"]
  },
  p2: {
    punch: ["ArrowLeft"],
    kick: ["ArrowUp"],
    block: ["ArrowDown"],
    ultimate: ["ArrowRight"]
  },
  fullscreen: ["KeyF"]  // Shared utility key
};
```

**Design Pattern**:
- P1 uses WASD (left side of keyboard)
- P2 uses Arrow keys (right side of keyboard)
- This prevents hand collision on shared keyboards

### Input Handling Implementation

The system uses two event listeners and a state tracking object:

```typescript
const keyState = useRef<Record<string, boolean>>({});  // Track held keys
const pendingRef = useRef<{ p1: ActionType[]; p2: ActionType[] }>({ p1: [], p2: [] });

// On key down: mark key as held, queue discrete actions
const handleKeyDown = (event: KeyboardEvent) => {
  if (event.repeat) return;  // Ignore key repeat events
  keyState.current[event.code] = true;

  // Queue discrete actions (attacks, abilities)
  if (p1Keys.punch.includes(event.code)) {
    pendingRef.current.p1.push("punch");
  }
  // ... other actions
};

// On key up: mark key as released
const handleKeyUp = (event: KeyboardEvent) => {
  keyState.current[event.code] = false;
};
```

### Building Input Frames

Each game loop frame constructs an `InputFrame` from current keyboard state:

```typescript
const buildInputFrame = (): InputFrame => {
  // Consume pending actions (cleared after use)
  const pending = pendingRef.current.p1.splice(0);
  const pendingP2 = pendingRef.current.p2.splice(0);

  // Check held state
  const blockHeld = p1Keys.block.some((code) => keyState.current[code]);
  const blockHeldP2 = p2Keys.block.some((code) => keyState.current[code]);

  return {
    p1: {
      block: blockHeld,
      pending
    },
    p2: {
      block: mode === "friend" ? blockHeldP2 : false,
      pending: mode === "friend" ? pendingP2 : [],
      isAI: mode !== "friend"
    }
  };
};
```

**Key Concepts**:
- **Pending actions** are consumed and cleared each frame (one-time events)
- **Held state** (like blocking) is checked continuously via `keyState`
- In bot mode, P1 controls both key zones; P2 input is ignored and AI takes over

---

## AI System

### AI Architecture

The AI system replaces P2 input when `isAI: true` is set. It uses a **seeded random number generator** for deterministic behavior.

```typescript
export type GameState = {
  // ... other fields
  ai: {
    seed: number;        // Current RNG seed
    cooldown: number;    // Time until next action
    blockTimer: number;  // Time remaining in block state
  };
};
```

### AI Decision Making

```typescript
function buildAiInput(
  state: GameState,
  opponent: Fighter,
  fighter: Fighter,
  dt: number
): PlayerInput {
  // Decrement timers
  state.ai.cooldown = Math.max(0, state.ai.cooldown - dt);
  state.ai.blockTimer = Math.max(0, state.ai.blockTimer - dt);

  // Decide to block based on opponent state
  const roll = random(state);  // Seeded random [0, 1)
  const willBlock =
    fighter.state !== "block" &&
    state.ai.blockTimer <= 0 &&
    (opponent.state === "ultimate" || (opponent.state !== "idle" && roll < 0.2));

  if (willBlock) {
    state.ai.blockTimer = 0.35 + random(state) * 0.2;  // Random duration
  }

  // Queue attack actions when ready
  const pending: ActionType[] = [];
  if (state.ai.cooldown <= 0 && state.ai.blockTimer <= 0 && fighter.state === "idle") {
    const attackRoll = random(state);
    if (fighter.rage >= fighter.stats.maxRage && attackRoll > 0.55) {
      pending.push("ultimate");
    } else if (attackRoll > 0.5) {
      pending.push("kick");
    } else {
      pending.push("punch");
    }
    state.ai.cooldown = 0.65 + random(state) * 0.9;  // Random cooldown
  }

  return {
    block: state.ai.blockTimer > 0,
    pending,
    isAI: true
  };
}
```

**AI Features**:
- **Deterministic**: Same seed produces same AI behavior (useful for replays, testing)
- **Cooldown-based**: Prevents spam, creates realistic timing
- **Reactive**: Blocks in response to opponent actions
- **Randomized timing**: Uses seeded RNG for varied but reproducible behavior

### Seeded Random Number Generator

```typescript
function nextSeed(seed: number): number {
  return (seed * 1664525 + 1013904223) % 2 ** 32;  // Linear congruential generator
}

function random(state: GameState): number {
  state.ai.seed = nextSeed(state.ai.seed);
  return state.ai.seed / 2 ** 32;  // Normalize to [0, 1)
}
```

This uses a **Linear Congruential Generator (LCG)** for fast, deterministic randomness.

---

## Game State Management

### State Structure

The core game state is a single object updated each frame:

```typescript
export type GameState = {
  mode: "fighting" | "finished";  // Game phase
  elapsed: number;                // Total elapsed time
  fighters: [Fighter, Fighter];   // Both player entities
  winnerId?: string;              // Set when game ends
  lastHit?: {                     // Most recent hit event
    attackerId: string;
    type: ActionType;
    blocked: boolean;
  };
  ai: {                          // AI state (only used in bot mode)
    seed: number;
    cooldown: number;
    blockTimer: number;
  };
};
```

### State Update Loop

The game uses a **fixed timestep simulation** updated via `requestAnimationFrame`:

```typescript
const loop = (time: number) => {
  if (!stateRef.current) return;

  // Calculate delta time (capped at 33ms to prevent spiral of death)
  const lastTime = (loop as any).lastTime ?? time;
  const delta = Math.min(0.033, (time - lastTime) / 1000);
  (loop as any).lastTime = time;

  // Update game state
  step(delta);

  // Continue loop if game not finished
  if (stateRef.current?.mode !== "finished") {
    animationRef.current = requestAnimationFrame(loop);
  }
};

const step = (dt: number) => {
  const state = stateRef.current;
  if (!state) return;

  // Build inputs for this frame
  const inputs = buildInputFrame();

  // Update game state with inputs
  updateGameState(state, inputs, dt);

  // Render
  drawScene(ctx, state);

  // Check for game end
  if (state.mode === "finished" && !reportedRef.current && state.winnerId) {
    reportedRef.current = true;
    onFinish?.({ winnerId: state.winnerId, reason: describeWinReason(state) });
  }
};
```

**Key Patterns**:
- **Delta time**: Ensures consistent speed across different frame rates
- **Time capping**: `Math.min(0.033, delta)` prevents simulation instability
- **Single state object**: All game state in one mutable object for performance
- **Ref-based state**: Uses React `useRef` to avoid re-renders

### State Initialization

```typescript
export function createGameState(
  left: ChefProfile,   // P1 configuration
  right: ChefProfile,  // P2 configuration
  options?: { seed?: number }
): GameState {
  return {
    mode: "fighting",
    elapsed: 0,
    fighters: [
      {
        id: left.id,
        // ... P1 initial state
        x: 0.4,        // Position as ratio of screen width
        facing: 1,     // 1 = right, -1 = left
        state: "idle",
        // ... other fields
      },
      {
        id: right.id,
        // ... P2 initial state
        x: 0.6,
        facing: -1,
        state: "idle",
        // ... other fields
      }
    ],
    ai: {
      seed: options?.seed ?? 42,
      cooldown: 0.45,
      blockTimer: 0
    }
  };
}
```

---

## Session Management

### Battle Creation Flow

```typescript
// 1. User selects fighters and mode
const handleSubmit = (event: React.FormEvent) => {
  event.preventDefault();

  // Generate unique battle ID
  const battleId = crypto.randomUUID() || String(Date.now());

  // Package selection data
  const payload = {
    battleId,
    filters,
    battleMode: opponentMode,  // "bot" or "friend"
    leftId: left.id,           // P1 selection
    rightId: right.id          // P2 selection
  };

  // Persist to sessionStorage (survives page navigation)
  sessionStorage.setItem("chefRoyaleSelection", JSON.stringify(payload));

  // Navigate to battle page
  router.push(`/battle/${battleId}`);
};
```

### Battle Page Initialization

```typescript
useEffect(() => {
  // Try to load from sessionStorage
  const stored = sessionStorage.getItem("chefRoyaleSelection");
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed.leftId && parsed.rightId) {
        const matched = getChefsByIds([parsed.leftId, parsed.rightId]);
        if (matched.length === 2) {
          setFighters([matched[0], matched[1]]);
          setBattleMode(parsed.battleMode === "friend" ? "friend" : "bot");
          return;
        }
      }
    } catch {
      // Fallback: generate random matchup
    }
  }

  // Fallback: Use battle ID as seed for deterministic selection
  const seed = hashStringToSeed(battleId);
  const [left, right] = pickTwoChefs({ diets: [], cuisine: "Any", pax: 2 }, seed);
  setFighters([left, right]);
}, [battleId]);
```

**Session Management Features**:
- **sessionStorage**: Data persists during browser session, cleared on tab close
- **Fallback behavior**: Gracefully handles missing/corrupt data
- **Deterministic fallback**: Same battle ID always generates same matchup
- **URL-based routing**: Battle ID in URL enables sharing, bookmarking

---

## Synchronization Model

### No Network Synchronization

This is a **local multiplayer** implementation with no client-server architecture:

- **Single source of truth**: One `GameState` object on the client
- **Shared screen**: Both players see the same rendered output
- **Shared input**: Both players' inputs processed in same game loop
- **No latency**: Inputs processed immediately (no network delay)
- **No authority conflicts**: No need for server reconciliation

### Deterministic Simulation

The game engine is **deterministic**: same inputs + same initial state = same outcome.

```typescript
// Seeded RNG for reproducible randomness
const seed = hashStringToSeed(battleId);
const state = createGameState(left, right, { seed });

// Same seed + same inputs = identical playback
```

**Benefits**:
- **Replays**: Can replay matches by storing input sequence
- **Testing**: Predictable AI behavior for automated tests
- **Debugging**: Reproduce bugs consistently

---

## Adapting This Architecture

### For Different Game Concepts

This multiplayer system can be reused for any **local, two-player, real-time game**:

1. **Replace entity types**: Swap `Fighter` with your game entities (cars, spaceships, etc.)
2. **Modify input mappings**: Adjust `KEYMAP` for your game actions
3. **Update state structure**: Define `GameState` for your game logic
4. **Implement update logic**: Write `updateGameState` for your game rules
5. **Add AI logic**: Implement `buildAiInput` for bot opponents

### Example: Racing Game Adaptation

```typescript
// 1. Define entities
type Racer = {
  id: string;
  position: { x: number; y: number };
  velocity: { x: number; y: number };
  lap: number;
  // ...
};

// 2. Define actions
type RacingAction = "boost" | "brake";

// 3. Define inputs
type PlayerInput = {
  steering: number;     // -1 to 1
  accelerate: boolean;
  pending: RacingAction[];
};

// 4. Update key mapping
const KEYMAP = {
  p1: {
    left: ["KeyA"],
    right: ["KeyD"],
    accelerate: ["KeyW"],
    boost: ["KeyS"]
  },
  p2: {
    left: ["ArrowLeft"],
    right: ["ArrowRight"],
    accelerate: ["ArrowUp"],
    boost: ["ArrowDown"]
  }
};

// 5. Implement update function
function updateGameState(state: RaceState, input: InputFrame, dt: number) {
  // Update racer positions, check collisions, update laps, etc.
}
```

### For Online Multiplayer

To extend this to **online multiplayer**, you would need:

1. **Client-Server Architecture**:
   - Server runs authoritative game state
   - Clients send inputs, receive state updates

2. **Input Serialization**:
   ```typescript
   // Client sends
   { frame: 123, input: { block: true, pending: ["punch"] } }

   // Server broadcasts
   { frame: 123, state: { fighters: [...], elapsed: 12.5 } }
   ```

3. **Lag Compensation**:
   - Client-side prediction (run simulation locally)
   - Server reconciliation (correct mispredictions)
   - Input buffering (smooth over packet loss)

4. **Network Layer**:
   - WebSockets for low-latency bidirectional communication
   - Or WebRTC for peer-to-peer connections

5. **Matchmaking System**:
   - Lobby creation and joining
   - Player pairing algorithms
   - Session management

---

## Audio System

### Audio Architecture

The system includes procedural audio using the Web Audio API:

```typescript
const audioRef = useRef<{ ctx: AudioContext | null; unlocked: boolean }>({
  ctx: null,
  unlocked: false
});

const ensureAudio = async () => {
  if (audioRef.current.ctx) return audioRef.current.ctx;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  const ctx = new AudioCtx();
  audioRef.current.ctx = ctx;
  return ctx;
};
```

### Event-Driven Sound Effects

```typescript
const playSfx = async (kind: "punch" | "kick" | "hit" | "block") => {
  switch (kind) {
    case "punch":
      await playTone(180, 0.12, "square", 0.06);
      break;
    case "kick":
      await playTone(140, 0.16, "triangle", 0.07);
      break;
    // ...
  }
};

// Triggered by input events
if (p1Keys.punch.includes(event.code)) {
  pendingRef.current.p1.push("punch");
  playSfx("punch");  // Audio feedback on input
}

// Triggered by state changes
if (state.lastHit) {
  playSfx(state.lastHit.blocked ? "block" : "hit");
}
```

**Pattern**: Decouple audio from game logic; trigger sounds based on events (inputs, state changes).

---

## Testing and Debugging

### Debug Hooks

The system exposes debug functions on the window object:

```typescript
window.render_game_to_text = () => {
  const state = stateRef.current;
  if (!state) return "{}";
  return JSON.stringify({
    mode: state.mode,
    fighters: state.fighters.map(f => ({
      id: f.id,
      hp: f.hp,
      state: f.state,
      // ...
    })),
    winnerId: state.winnerId ?? null,
    elapsed: Number(state.elapsed.toFixed(2))
  });
};

window.advanceTime = (ms: number) => {
  // Manually step simulation forward
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) {
    updateGameState(state, inputs, 1 / 60);
  }
  drawScene(ctx, state);
};
```

**Usage**:
```javascript
// In browser console
window.render_game_to_text()  // Get current game state as JSON
window.advanceTime(1000)       // Advance game by 1 second
```

### Automated Testing

The deterministic nature enables automated testing:

```typescript
// Playwright test example
test('AI should win against no input', async ({ page }) => {
  await page.goto('/battle/test-123');

  // Wait for game to finish
  await page.waitForSelector('.winOverlay');

  // Check AI won
  const state = await page.evaluate(() => window.render_game_to_text());
  const parsed = JSON.parse(state);
  expect(parsed.winnerId).toBe('right-player-id');
});
```

---

## Performance Considerations

### Optimization Strategies

1. **Single State Object**:
   - Mutable state avoids garbage collection pressure
   - No immutable updates = no object cloning

2. **Ref-based State**:
   ```typescript
   const stateRef = useRef<GameState | null>(null);
   ```
   - Bypasses React's re-render cycle
   - Direct mutations for 60 FPS performance

3. **Canvas Rendering**:
   - Manual drawing avoids React DOM reconciliation
   - Full control over render cycle

4. **Minimal Effect Dependencies**:
   ```typescript
   useEffect(() => {
     // ... game loop setup
     return cleanup;
   }, [left, right, battleId, mode, onFinish]);  // Only re-initialize on these changes
   ```

5. **Event Listener Management**:
   - Attach once in effect, clean up on unmount
   - Avoids repeated attach/detach cycles

---

## Summary

### Key Architectural Patterns

| Pattern | Purpose |
|---------|---------|
| **Frame-based input** | Collect all inputs each frame, process atomically |
| **Pending + Held state** | Discrete actions (pending) vs continuous state (held) |
| **AI as input source** | AI produces same `PlayerInput` structure as humans |
| **Seeded RNG** | Deterministic AI for testing and replays |
| **Single mutable state** | Performance optimization, avoid GC pressure |
| **sessionStorage** | Persist selection across page navigation |
| **Ref-based state** | Bypass React renders for high-frequency updates |
| **Delta time** | Frame-rate-independent simulation |

### Reusability Checklist

To adapt this architecture for a new game:

- [ ] Define your entity types (replace `Fighter`)
- [ ] Define your action types (replace `ActionType`)
- [ ] Design your `PlayerInput` structure
- [ ] Map keyboard inputs to actions
- [ ] Implement `createGameState` for initialization
- [ ] Implement `updateGameState` for game logic
- [ ] Implement `buildAiInput` for bot behavior (optional)
- [ ] Implement rendering function (replace `drawScene`)
- [ ] Add audio feedback (replace `playSfx`)
- [ ] Add win condition detection
- [ ] Test with deterministic seeds

---

## Files Reference

| File | Purpose |
|------|---------|
| `lib/gameEngine.ts` | Core game state, update logic, AI system |
| `components/GameCanvas.tsx` | Input handling, game loop, rendering |
| `components/FilterForm.tsx` | Player selection, session creation |
| `app/battle/[id]/page.tsx` | Battle page, session loading, results |

---

## Conclusion

This multiplayer architecture provides a solid foundation for **local two-player games** with optional AI opponents. Its deterministic simulation, frame-based input model, and efficient state management make it suitable for real-time action games, while remaining simple enough to understand and modify.

The system can be adapted for different game genres (racing, platforming, sports) or extended with online multiplayer capabilities by adding a network layer and server authority.
