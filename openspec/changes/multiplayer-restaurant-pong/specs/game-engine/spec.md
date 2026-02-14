## ADDED Requirements

### Requirement: Server-authoritative game simulation
The server SHALL run a Pong game simulation at a fixed 60Hz tick rate. The server is the single source of truth for ball position, paddle positions, collisions, and score. Clients MUST NOT independently simulate ball physics.

#### Scenario: Tick loop runs at consistent rate
- **WHEN** a game is in the "playing" state
- **THEN** the server SHALL execute exactly one physics update every ~16.67ms (60 ticks per second)

#### Scenario: Tick continues until game ends
- **WHEN** a player reaches the winning score
- **THEN** the server SHALL stop the tick loop and transition the game to the "finished" state

### Requirement: Ball movement and physics
The ball SHALL move in a straight line at a defined velocity, bouncing off the top and bottom walls. The ball's X and Y position SHALL be normalized to the range [0, 1] relative to the playing field dimensions.

#### Scenario: Ball bounces off top wall
- **WHEN** the ball's Y position reaches 0 (top boundary)
- **THEN** the ball's Y velocity SHALL be inverted (reflected downward)

#### Scenario: Ball bounces off bottom wall
- **WHEN** the ball's Y position reaches 1 (bottom boundary)
- **THEN** the ball's Y velocity SHALL be inverted (reflected upward)

#### Scenario: Ball speed increases per rally
- **WHEN** the ball collides with a paddle
- **THEN** the ball's speed SHALL increase by a defined increment, up to a maximum cap

#### Scenario: Ball resets after a point
- **WHEN** a point is scored
- **THEN** the ball SHALL return to the center of the field, pause briefly, and launch toward the player who was scored on, at the base speed

### Requirement: Paddle control
Each player SHALL control a paddle that moves vertically along their respective side of the field. The paddle position is a normalized Y coordinate [0, 1] representing the paddle's center. The paddle MUST NOT extend beyond the top or bottom boundaries.

#### Scenario: Paddle follows player input
- **WHEN** the server receives a paddle Y input from a player
- **THEN** the server SHALL update that player's paddle position to the received value, clamped to keep the paddle within bounds

#### Scenario: Paddle has defined height
- **WHEN** the game is initialized
- **THEN** each paddle SHALL have a height of 15% of the field height

### Requirement: Collision detection
The server SHALL detect collisions between the ball and paddles. Collision detection MUST run every tick to prevent the ball from passing through paddles.

#### Scenario: Ball hits left paddle
- **WHEN** the ball's X position reaches the left paddle zone AND the ball's Y position overlaps the left paddle's range
- **THEN** the ball's X velocity SHALL be inverted (reflected rightward) and the ball's angle SHALL be adjusted based on where it hit the paddle (center = straight, edges = angled)

#### Scenario: Ball hits right paddle
- **WHEN** the ball's X position reaches the right paddle zone AND the ball's Y position overlaps the right paddle's range
- **THEN** the ball's X velocity SHALL be inverted (reflected leftward) with angle adjustment based on hit position

#### Scenario: Ball passes left paddle (right scores)
- **WHEN** the ball's X position passes beyond the left paddle without collision
- **THEN** the right player's score SHALL increment by 1

#### Scenario: Ball passes right paddle (left scores)
- **WHEN** the ball's X position passes beyond the right paddle without collision
- **THEN** the left player's score SHALL increment by 1

### Requirement: Win condition
The game SHALL end when one player reaches the target score. The default target score SHALL be 5.

#### Scenario: Player reaches target score
- **WHEN** a player's score reaches 5
- **THEN** the game state SHALL transition to "finished" and that player SHALL be recorded as the winner

#### Scenario: Game state broadcast on finish
- **WHEN** the game transitions to "finished"
- **THEN** the server SHALL broadcast a `game_over` message to both clients containing the winner side and the selected restaurant

### Requirement: Game state structure
The server SHALL maintain a game state object containing: ball position (x, y), ball velocity (vx, vy), left paddle Y, right paddle Y, left score, right score, game phase ("waiting", "countdown", "playing", "finished"), and winner side.

#### Scenario: State is serializable
- **WHEN** the server broadcasts game state
- **THEN** the state SHALL be serialized as JSON and contain all fields needed for the client to render the current frame

#### Scenario: State broadcast rate
- **WHEN** the game is in "playing" phase
- **THEN** the server SHALL broadcast the full game state to both clients every tick (60Hz)
