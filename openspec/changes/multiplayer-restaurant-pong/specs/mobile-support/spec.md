## ADDED Requirements

### Requirement: Touch-based paddle control
On touch devices, the player SHALL control their paddle by touching and dragging on the game canvas. The paddle's Y position SHALL follow the touch Y position.

#### Scenario: Touch moves paddle
- **WHEN** the player touches or drags on the game canvas on a touch device
- **THEN** the paddle SHALL move to match the touch's Y coordinate (normalized to the canvas height)

#### Scenario: Touch outside canvas ignored
- **WHEN** the player touches outside the game canvas area
- **THEN** the paddle position SHALL NOT change

#### Scenario: Multi-touch handled gracefully
- **WHEN** multiple touch points are active on the canvas
- **THEN** the system SHALL use only the first touch point for paddle control and ignore additional touches

### Requirement: Mouse-based paddle control on desktop
On desktop browsers, the player SHALL control their paddle by moving the mouse over the game canvas.

#### Scenario: Mouse moves paddle
- **WHEN** the player moves the mouse over the game canvas on a desktop browser
- **THEN** the paddle SHALL move to match the mouse's Y coordinate (normalized to the canvas height)

#### Scenario: Mouse leaves canvas
- **WHEN** the mouse leaves the canvas area
- **THEN** the paddle SHALL remain at its last known position

### Requirement: Responsive canvas scaling
The game canvas SHALL scale to fit the available viewport while maintaining a fixed aspect ratio. The canvas MUST fill the maximum available width or height without exceeding the viewport.

#### Scenario: Desktop viewport
- **WHEN** the game is viewed on a desktop browser (viewport width > 768px)
- **THEN** the canvas SHALL scale to fit within the viewport with appropriate margins, maintaining a 16:9 or 4:3 aspect ratio

#### Scenario: Mobile portrait viewport
- **WHEN** the game is viewed on a mobile device in portrait orientation
- **THEN** the canvas SHALL fill the available width and scale height proportionally, remaining fully visible without scrolling

#### Scenario: Mobile landscape viewport
- **WHEN** the game is viewed on a mobile device in landscape orientation
- **THEN** the canvas SHALL fill the available height and scale width proportionally

#### Scenario: Window resize
- **WHEN** the browser window is resized
- **THEN** the canvas SHALL re-scale smoothly to fit the new dimensions without reloading or interrupting gameplay

### Requirement: Responsive UI layout
All UI screens (landing, lobby, end screen) SHALL adapt to mobile viewports. Text, buttons, and inputs MUST remain usable at mobile screen sizes.

#### Scenario: Landing page on mobile
- **WHEN** the landing page is viewed on a mobile device
- **THEN** the title, buttons, and room code input SHALL be legible and tappable without zooming

#### Scenario: Lobby on mobile
- **WHEN** the lobby is viewed on a mobile device
- **THEN** the room code, player slots, and ready button SHALL be visible and interactable without horizontal scrolling

#### Scenario: End screen on mobile
- **WHEN** the end screen is viewed on a mobile device
- **THEN** the restaurant name, logo, and play-again button SHALL be fully visible without scrolling

### Requirement: No layout breaking
The application SHALL NOT exhibit layout breakage (overflow, horizontal scrolling, overlapping elements, or cut-off content) on any screen size from 320px width and above.

#### Scenario: Minimum supported width
- **WHEN** the viewport width is 320px (smallest common phone width)
- **THEN** all content SHALL be fully visible and functional without horizontal scrolling

#### Scenario: Viewport meta tag
- **WHEN** the HTML document is loaded
- **THEN** the viewport meta tag SHALL be set to `width=device-width, initial-scale=1` to prevent mobile browsers from zooming out

### Requirement: Touch event handling does not interfere with scrolling
The game canvas SHALL prevent default touch behavior (scrolling, zooming) only when the touch originates on the canvas during active gameplay.

#### Scenario: Touch on canvas during game
- **WHEN** the player touches the canvas while the game is in "playing" phase
- **THEN** the default scroll/zoom behavior SHALL be prevented (the touch controls the paddle)

#### Scenario: Touch on non-canvas elements
- **WHEN** the player touches buttons, inputs, or other UI elements
- **THEN** normal touch behavior (tapping, scrolling) SHALL NOT be prevented
