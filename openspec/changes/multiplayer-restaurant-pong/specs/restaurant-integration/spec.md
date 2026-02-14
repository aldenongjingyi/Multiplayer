## ADDED Requirements

### Requirement: Restaurant data loading
The server SHALL load restaurant data from a bundled JSON file at startup. Each restaurant record MUST contain at minimum: `id`, `name`, `logo` (URL), `level` (floor), and `image` (URL).

#### Scenario: Data loaded at startup
- **WHEN** the server process starts
- **THEN** it SHALL parse the restaurant JSON file and hold the full list in memory

#### Scenario: Data file missing or invalid
- **WHEN** the restaurant JSON file is missing or contains invalid JSON
- **THEN** the server SHALL fail to start with a clear error message

### Requirement: Random restaurant assignment per game
When a room is created, the server SHALL randomly select 2 distinct restaurants from the dataset and assign one to the left side and one to the right side. The assignment SHALL be stored in the room state.

#### Scenario: Two restaurants assigned at room creation
- **WHEN** a new room is created
- **THEN** the server SHALL select 2 different restaurants at random and assign one to "left" and one to "right"

#### Scenario: Assignments are distinct
- **WHEN** restaurants are assigned to a room
- **THEN** the left and right restaurants MUST be different entries (different `id` values)

#### Scenario: Assignments are hidden during play
- **WHEN** the game is in "countdown" or "playing" phase
- **THEN** the server SHALL NOT reveal restaurant assignments to clients

### Requirement: Restaurant selection based on loser
When the game ends, the losing player's assigned restaurant SHALL be selected as the group's dining choice.

#### Scenario: Left player loses
- **WHEN** the right player wins the game
- **THEN** the selected restaurant SHALL be the one assigned to the left side

#### Scenario: Right player loses
- **WHEN** the left player wins the game
- **THEN** the selected restaurant SHALL be the one assigned to the right side

#### Scenario: Disconnect determines loser
- **WHEN** a player disconnects during gameplay, forfeiting the match
- **THEN** the disconnected player's assigned restaurant SHALL be selected

### Requirement: Restaurant reveal in game_over message
The `game_over` message SHALL include the full restaurant object (name, logo, level, image) of the selected restaurant.

#### Scenario: game_over contains restaurant data
- **WHEN** the server sends a `game_over` message
- **THEN** the message SHALL include: `winner` (side), and `restaurant` (object with `id`, `name`, `logo`, `level`, `image`)

### Requirement: Play again with new restaurants
When players choose to play again, the server SHALL assign 2 new randomly selected restaurants for the new game.

#### Scenario: Rematch generates new assignments
- **WHEN** both players agree to play again within the same room
- **THEN** the server SHALL select 2 new distinct restaurants and reset the game state
