## ADDED Requirements

### Requirement: Landing page
The application SHALL present a landing page with the game title, a "Create Game" button, and a "Join Game" section with a room code input field.

#### Scenario: User visits the app
- **WHEN** a user navigates to the root URL
- **THEN** the page SHALL display the game title, a prominent "Create Game" button, and an input field with a "Join Game" button for entering a room code

#### Scenario: Create game initiates room
- **WHEN** the user clicks "Create Game"
- **THEN** the client SHALL connect to the WebSocket server, send a `create_room` message, receive the room code, and navigate to the lobby page

#### Scenario: Join game with room code
- **WHEN** the user enters a 4-character room code and clicks "Join Game"
- **THEN** the client SHALL connect to the WebSocket server, send a `join_room` message with the code, and navigate to the lobby page on success

#### Scenario: Join game with invalid code
- **WHEN** the user enters an invalid or non-existent room code
- **THEN** the client SHALL display an error message ("Room not found" or "Room is full") without navigating

### Requirement: Lobby screen
The lobby SHALL show both player slots, the room code for sharing, and a "Ready" button. The game countdown begins when both players are ready.

#### Scenario: Creator sees lobby
- **WHEN** the room creator reaches the lobby
- **THEN** the lobby SHALL display the room code prominently (for sharing), the creator's player slot as occupied, the opponent slot as "Waiting for opponent...", and a "Ready" button

#### Scenario: Opponent joins
- **WHEN** the second player joins the room
- **THEN** both clients SHALL see both player slots as occupied

#### Scenario: Player presses ready
- **WHEN** a player clicks the "Ready" button
- **THEN** their slot SHALL visually indicate "Ready" status and the server SHALL be notified

#### Scenario: Countdown begins
- **WHEN** both players are ready
- **THEN** a 3-second countdown SHALL be displayed (3... 2... 1... GO!) and the view SHALL transition to the gameplay screen

### Requirement: Gameplay screen
During gameplay, the screen SHALL display the Pong game canvas with a minimal HUD showing the current score for both players.

#### Scenario: Game renders in real-time
- **WHEN** the game is in "playing" phase
- **THEN** the client SHALL render the ball, both paddles, and the playing field on a canvas element at the display's refresh rate, interpolating between server state updates

#### Scenario: Score display
- **WHEN** a point is scored
- **THEN** the score display SHALL update immediately and a brief visual effect SHALL indicate which side scored

#### Scenario: Minimal HUD
- **WHEN** the game is active
- **THEN** only the score and game field SHALL be visible — no extraneous UI elements SHALL obscure gameplay

### Requirement: End screen with restaurant reveal
When the game ends, the screen SHALL display a dramatic reveal of the selected restaurant with an animation, the restaurant name, logo, and metadata.

#### Scenario: Winner/loser messaging
- **WHEN** the game ends
- **THEN** the screen SHALL display contextual messaging — the winner sees "You won!" and the loser sees "You're eating at: [Restaurant Name]"

#### Scenario: Restaurant reveal animation
- **WHEN** the end screen appears
- **THEN** the restaurant name and logo SHALL be revealed with a dramatic animation (fade-in, scale-up, or similar visual flourish) — not an instant static display

#### Scenario: Restaurant details shown
- **WHEN** the restaurant is revealed
- **THEN** the end screen SHALL display the restaurant name, logo image, and floor level

#### Scenario: Play again option
- **WHEN** the end screen is displayed
- **THEN** a "Play Again" button SHALL be visible, allowing both players to start a new round with new restaurant assignments

### Requirement: Visual design standards
The application SHALL have a modern, clean, production-level visual design. Default browser styles MUST NOT be visible.

#### Scenario: Custom styling throughout
- **WHEN** any page or screen is rendered
- **THEN** all elements SHALL use custom typography, styled buttons with hover/press states, smooth transitions, and a cohesive color scheme

#### Scenario: No default browser chrome
- **WHEN** the user interacts with form elements or buttons
- **THEN** default browser button styles, input styles, and focus rings SHALL be replaced with custom styles

### Requirement: Procedural audio feedback
The game SHALL produce sound effects using the Web Audio API for key game events.

#### Scenario: Ball hits paddle
- **WHEN** the ball collides with a paddle
- **THEN** a short percussive tone SHALL play

#### Scenario: Point scored
- **WHEN** a point is scored
- **THEN** a distinct scoring sound SHALL play

#### Scenario: Restaurant reveal
- **WHEN** the restaurant reveal animation begins
- **THEN** a dramatic reveal sound (ascending tone or flourish) SHALL play

#### Scenario: Audio respects user interaction
- **WHEN** the user has not yet interacted with the page
- **THEN** audio SHALL NOT auto-play (Web Audio API requires user gesture to initialize)
