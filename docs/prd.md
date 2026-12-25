# Requirements Document

## 1. Application Overview
Mesta Chat is a privacy-focused web messaging platform featuring secure authentication, end-to-end encrypted messaging, peer-to-peer file transfer, an in-app full-screen camera system, an encrypted in-app location sharing system with interactive map previews, a WhatsApp-style message composer, stacked swipe-card Movements, WebRTC calling, and message forwarding capabilities with anti-spam rate limits. This release delivers a redesigned, premium desktop calling experience for both 1-to-1 and group audio/video calls, alongside the native \"Mesta Peek\" (One-Time View) ephemeral messaging feature. The desktop calling interface leverages full widescreen viewport dimensions, presenting large active video feeds, floating picture-in-picture secondary feeds for 1-to-1 calls, a dynamic active-speaker stage with dedicated participant side panels for group calls, screen sharing, real-time in-call controls, connection indicators, and full-screen presentation without video distortion.

## 2. User & Usage Scenarios
- **Desktop Calling Users (1-to-1 Calls)**:
  - Initiate or join 1-to-1 audio or video calls on desktop browsers.
  - View the remote participant in a large, unconstrained viewport while previewing the local video feed in a draggable/docked floating picture-in-picture window.
  - Toggle microphone mute, camera toggle, screen sharing, in-call chat, and full-screen mode from a streamlined bottom floating control bar.
- **Desktop Calling Users (Group Calls)**:
  - Initiate or join group audio, video, or hybrid calls on desktop browsers.
  - View the active speaker dynamically featured on the primary main stage, with remaining participants rendered in an organized side thumbnail panel.
  - Access in-call participant roster management, raise reactions, exchange in-call messages, and toggle screen shares.
- **General Messaging Users (Senders & Recipients)**:
  - Utilize Mesta Peek single-view messaging for text, voice notes, photos, videos, and documents with instant memory purge upon closure.
  - Access standard encrypted messaging, camera capture, location sharing, and P2P file transfers across desktop and mobile browsers.
- **Super Admins**:
  - Monitor user accounts, rate limits, calling server health metrics, and audit logs without access to decrypted user content or call streams.

## 3. Page Structure & Functional Specifications

```
Mesta Chat
├── 1. Landing Page
├── 2. Authentication Pages
│   ├── Registration
│   ├── Login
│   └── Password Recovery
├── 3. User Application
│   ├── Top Header (Logo, Notification Center, Settings)
│   ├── Navigation
│   │   ├── Chats Module
│   │   │   ├── Direct & Group Conversation Channels
│   │   │   ├── Chat Message List
│   │   │   │   ├── Standard Encrypted Messages & Media
│   │   │   │   ├── Mesta Peek Message Cards
│   │   │   │   │   ├── Unopened State (Tap to view once)
│   │   │   │   │   ├── Consumed State (Permanently Opened / Expired)
│   │   │   │   │   └── Sender Status Indicator (Not Yet Viewed / Viewed by X)
│   │   │   │   ├── Mesta Peek Secure Viewer Overlay
│   │   │   │   ├── Single Message Actions (Reply, Forward, Delete, Revoke Peek)
│   │   │   │   └── Multi-Select Mode
│   │   │   ├── Message Composer (Attachment, Text, Peek Toggle, Camera, Mic, Send)
│   │   │   ├── Pre-Send Media Preview Modal
│   │   │   ├── In-App Full-Screen Camera Interface
│   │   │   ├── Attachment Action Menu
│   │   │   ├── In-App Location Interface
│   │   │   └── P2P File Transfer System
│   │   ├── Find Friends Module
│   │   ├── Calls Module
│   │   │   ├── Call History & Active Channels
│   │   │   ├── Desktop Call Stage (Desktop Viewports Only)
│   │   │   │   ├── Call Header (Participant / Group Name, Duration Counter, Connection Quality Badge, Full-Screen Toggle)
│   │   │   │   ├── Primary Video / Speaker Stage (Aspect-Ratio Fitted Presentation)
│   │   │   │   ├── 1-to-1 Floating Self-View Window (Picture-in-Picture)
│   │   │   │   ├── Group Call Participant Side Panel (Thumbnails, Audio Waveforms, Mute Indicators)
│   │   │   │   ├── In-Call Collapsible Side Drawer (In-Call Text Chat & Participant List)
│   │   │   │   └── Bottom Floating Control Bar
│   │   │   │       ├── Microphone Toggle Button (Mute / Unmute)
│   │   │   │       ├── Camera Toggle Button (Video On / Off)
│   │   │   │       ├── Screen Share Button (Start / Stop)
│   │   │   │       ├── Participant List Drawer Toggle
│   │   │   │       ├── In-Call Chat Drawer Toggle
│   │   │   │       ├── In-Call Reactions Menu Button
│   │   │   │       └── End Call Button
│   │   │   └── Mobile / Tablet Calling Interface (Preserved Default Layout)
│   │   ├── Movements Module
│   │   └── Profile Module
│   ├── Notification Center
│   └── Settings Module
└── 4. Super Admin Panel
    ├── User Management
    ├── Security & Audit Logs
    ├── Reports & Moderation
    └── System & Configuration
```

### 3.1 Authentication & Top Header
- **Authentication**: Registration with username validation, email OTP verification, password login, and account recovery.
- **Top Header**: Global brand identity, notification badge indicator, and settings shortcut.

### 3.2 Desktop Calling Redesign (Desktop Only)
- **Desktop Viewport Layout Engine**:
  - Replaces narrow portrait/centred 9:16 framing on desktop screens with a full-width, responsive widescreen interface.
  - Mobile and tablet calling views remain completely unchanged.
- **1-to-1 Call Layout**:
  - **Main Stage**: Maximizes the remote participant's video or avatar profile card across the desktop viewport, maintaining native camera aspect ratios (letterboxing/pillarboxing where necessary) to avoid video distortion.
  - **Floating Self-View**: Displays the local user video stream in a compact, floating picture-in-picture window overlay with rounded corners and subtle drop shadow, positioned over the lower corner without obscuring main controls.
- **Group Call Layout**:
  - **Active Speaker Stage**: Prominently spotlights the active speaker or active screen share in the primary stage area.
  - **Participant Side Panel**: Arranges non-active participants in a vertical right-hand grid panel showing video streams, avatar fallbacks, participant names, and live audio activity rings.
- **Call Header & Indicators**:
  - Displays call title (recipient name or group name), real-time elapsed call duration timer (HH:MM:SS), and visual WebRTC connection quality indicator (Good, Fair, Poor).
  - Includes windowed to full-screen toggle button supporting browser full-screen APIs.
- **Bottom Floating Control Bar**:
  - Positioned centrally at the bottom with clear visual active/inactive states:
    - **Microphone**: Toggles audio transmission on and off.
    - **Camera**: Toggles local video stream on and off.
    - **Screen Share**: Prompts desktop browser screen/window picker to broadcast screen content.
    - **Participants**: Toggles a side drawer displaying all connected participants and mute statuses.
    - **Chat**: Toggles the in-call text messaging drawer.
    - **Reactions**: Opens quick floating emoji reaction tray.
    - **End Call**: Terminate connection and tear down WebRTC media streams.

### 3.3 Chats Module: Mesta Peek (One-Time View)
- **Supported Formats**: Ephemeral text, voice recordings, captured photos, recorded videos, and attached documents.
- **Sender Controls**: Toggle Mesta Peek mode in composer or pre-send preview modal; cancel unread Peek items prior to recipient opening; monitor real-time viewed/unopened delivery status.
- **Recipient Viewing**: Unopened Mesta Peek message card displays \"Tap to view once\"; opening launches a secure full-screen overlay; closing immediately purges decryption data from local memory and permanently invalidates access tokens.
- **Group Isolation**: Each group participant holds an independent access token; one member viewing does not consume the item for others.

### 3.4 Message Stream, Camera, Location, and Core Modules
- **Messaging & Forwarding**: Standard encrypted messaging, multi-select forwarding capped at 5 messages/recipients with anti-spam hourly rate limits (Mesta Peek items strictly excluded from forwarding).
- **In-App Camera & Location**: Full-screen in-app camera with lens and flash controls; OpenFreeMap interactive location sharing.
- **P2P File Transfer & Movements**: Direct encrypted file sharing and stacked 24-hour card feed.
- **Super Admin Panel**: User list management, security audit logging, and service health monitoring.

## 4. Business Rules & Core Logic
1. **Desktop Calling Viewport Rule**: The widescreen desktop call layout activates exclusively when the client viewport qualifies as desktop-class. Mobile and tablet breakpoints strictly render the default mobile calling UI.
2. **Video Distortion Prevention**: Remote and local video streams must render with aspect-ratio preservation (object-fit: contain/cover with constrained ratios) to prevent stretching, distortion, or unwanted cropping across standard and full-screen modes.
3. **Active Speaker Arbitration**: In group calls, the participant generating the dominant audio stream automatically transitions into the main stage. If a participant shares their screen, the screen share stream takes permanent priority on the main stage until stopped.
4. **WebRTC & E2EE Continuity**: Desktop interface enhancements utilize the existing WebRTC signaling, ICE candidate exchanges, TURN relay routing, and media encryption pipelines without altering underlying cryptography protocols.
5. **Functional Control Synchronization**: Control bar actions directly bind to live media tracks: muting audio disables the active MediaStreamTrack; disabling camera replaces local video with the user's avatar card across all peer connections.
6. **One-Time Peek Access Enforcement**: Server-side token validation guarantees that once a recipient decrypts a Mesta Peek message, the token is recorded as consumed and all subsequent requests are rejected.
7. **In-Memory Ephemeral Storage**: Content viewed within the Mesta Peek overlay is held exclusively in volatile memory and purged immediately upon exiting the overlay.
8. **Forwarding Prohibition for Peek**: Mesta Peek messages cannot be forwarded, quoted, or included in multi-select batches.
9. **Screen Share Exclusivity**: Only one participant in a group call may share a screen at any given time; initiating a new screen share prompts confirmation if another stream is active.
10. **Brand and Theme Consistency**: All desktop calling UI components, buttons, badges, typography, and controls must strictly adhere to Mesta Chat design tokens and color schemes.

## 5. Exceptions & Boundary Cases

| Scenario | Condition | Handling |
| :--- | :--- | :--- |
| Screen Share Permission Denied | User cancels browser screen picker dialog | Revert Screen Share button to inactive state without interrupting active audio/video feeds. |
| Camera / Mic Hardware Disconnect | Peripheral unplugged or permission revoked mid-call | Gracefully switch media track to disabled, show avatar placeholder, and display hardware disconnect notice. |
| Network Quality Degradation | WebRTC packet loss or high latency detected | Update connection quality badge to \"Poor\", automatically downscale video stream resolution to prioritize audio stability. |
| Window Resizing / Full-Screen Exit | Desktop browser window resized or Esc pressed during full-screen | Dynamically recalculate layout dimensions, reposition floating PiP and side panels without reloading stream elements. |
| Second Attempt to Open Mesta Peek | Recipient taps already consumed Peek card | Reject request, maintain \"Opened\" card state, and show expiration notice. |
| Concurrent Multi-Device Peek Access | Same account attempts opening same Peek item simultaneously on two devices | Atomic server lock grants access to first request and permanently rejects second request. |

## 6. Acceptance Criteria
1. On desktop viewports, initiating or answering a 1-to-1 call renders a full-width desktop layout with the remote participant large on the main stage and local user in a floating picture-in-picture window.
2. On desktop viewports, joining a group call renders the active speaker on the primary stage and other participants in the dedicated side panel.
3. The bottom floating control bar provides operational toggle controls for Microphone, Camera, Screen Share, Participants drawer, Chat drawer, Reactions tray, and End Call.
4. Screen sharing broadcasts the selected desktop window or screen to remote participants, replacing the main stage video without terminating existing audio streams.
5. Full-screen mode toggles smoothly without video stretching or aspect ratio distortion.
6. The call header accurately displays the call duration counter and WebRTC connection quality status in real time.
7. Mobile and tablet calling layouts remain unchanged and function normally.
8. Senders can dispatch text, audio, photo, video, and document Mesta Peek messages with verified one-time viewing enforcement.
9. Recipients viewing a Mesta Peek item experience immediate memory clearance and token consumption upon closing the viewer overlay.
10. Standard encrypted messaging, multi-select forwarding rate limits, camera, location sharing, and P2P file transfers operate without regressions.

## 7. Out of Scope (Current Release)
1. Virtual background replacement and live blur effects for video feeds.
2. Cloud call recording and server-side transcription.
3. Multiparty screen sharing simultaneously by multiple participants in a single call.
4. Hardware-level screenshot blocking on unsupported browser operating systems.
5. Scheduled call calendars and recurring meeting invites.