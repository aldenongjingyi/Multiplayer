## ADDED Requirements

### Requirement: WebSocket server
The system SHALL run a standalone WebSocket server using the `ws` library on a configurable port (default 3001). The server SHALL accept connections from browser clients and manage the full lifecycle of connections.

#### Scenario: Server starts and listens
- **WHEN** the server process starts
- **THEN** it SHALL begin listening for WebSocket connections on the configured port

#### Scenario: Client connects
- **WHEN** a browser client opens a WebSocket connection
- **THEN** the server SHALL accept the connection and await a `create_room` or `join_room` message

### Requirement: Room creation
A client SHALL be able to create a new game room. The server SHALL generate a unique 4-character uppercase alphanumeric room code and assign the creating player as the "left" player.

#### Scenario: Successful room creation
- **WHEN** a client sends a `create_room` message
- **THEN** the server SHALL create a new room, generate a unique 4-character code, assign the client as the "left" player, and respond with a `room_created` message containing the room code and player assignment

#### Scenario: Room code uniqueness
- **WHEN** a generated room code already exists in active rooms
- **THEN** the server SHALL regenerate until a unique code is produced

### Requirement: Room joining
A client SHALL be able to join an existing room by providing the room code. The joining player is assigned as the "right" player.

#### Scenario: Successful room join
- **WHEN** a client sends a `join_room` message with a valid room code that has exactly one player
- **THEN** the server SHALL add the client as the "right" player and broadcast a `player_joined` message to both clients

#### Scenario: Room is full
- **WHEN** a client attempts to join a room that already has 2 players
- **THEN** the server SHALL respond with an `error` message: "Room is full"

#### Scenario: Room does not exist
- **WHEN** a client sends a `join_room` message with a code that does not match any active room
- **THEN** the server SHALL respond with an `error` message: "Room not found"

### Requirement: Room capacity enforcement
Each room SHALL support a maximum of 2 players. The server MUST reject any additional connection attempts to a full room.

#### Scenario: Third player attempts to join
- **WHEN** a third client attempts to join a room with 2 connected players
- **THEN** the server SHALL reject the connection with an error and NOT displace existing players

### Requirement: Ready state and countdown
Both players MUST signal readiness before the game begins. Once both players are ready, a 3-second countdown SHALL begin.

#### Scenario: Player signals ready
- **WHEN** a client sends a `player_ready` message
- **THEN** the server SHALL mark that player as ready

#### Scenario: Both players ready
- **WHEN** both players in a room are marked as ready
- **THEN** the server SHALL broadcast `countdown` messages at 3, 2, 1, then start the game tick loop

### Requirement: Input transmission
During gameplay, clients SHALL send their paddle position to the server. The server SHALL buffer the latest input per player and apply it on the next tick.

#### Scenario: Client sends paddle input
- **WHEN** a client sends an `input` message with a `paddleY` value (normalized 0–1)
- **THEN** the server SHALL store the value as that player's latest paddle position

#### Scenario: Input without active game
- **WHEN** a client sends an `input` message while the game is not in "playing" phase
- **THEN** the server SHALL ignore the input silently

### Requirement: State broadcast
The server SHALL broadcast the authoritative game state to all connected clients in a room every tick during gameplay.

#### Scenario: State sent to both players
- **WHEN** a game tick completes
- **THEN** the server SHALL send a `game_state` message to both connected clients containing the full serialized state

### Requirement: Disconnect handling
The server SHALL detect client disconnections and handle them gracefully.

#### Scenario: Player disconnects during game
- **WHEN** a player's WebSocket connection closes while the game is in "playing" phase
- **THEN** the server SHALL end the game immediately, declare the remaining connected player as the winner, and send a `game_over` message

#### Scenario: Player disconnects in lobby
- **WHEN** a player's WebSocket connection closes while in the lobby (before game start)
- **THEN** the server SHALL notify the remaining player with an `opponent_disconnected` message and keep the room open for a new joiner

#### Scenario: Both players disconnect
- **WHEN** both players disconnect from a room
- **THEN** the server SHALL destroy the room after a 30-second grace period

### Requirement: Message validation
The server SHALL validate all incoming messages and reject malformed or unexpected messages.

#### Scenario: Invalid message format
- **WHEN** a client sends a message that is not valid JSON or lacks a `type` field
- **THEN** the server SHALL ignore the message and optionally log a warning

#### Scenario: Invalid paddle value
- **WHEN** a client sends an `input` message with a `paddleY` value outside [0, 1]
- **THEN** the server SHALL clamp the value to the valid range
