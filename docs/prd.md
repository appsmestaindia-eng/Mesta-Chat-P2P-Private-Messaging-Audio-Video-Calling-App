# Requirements Document

## 1. Application Overview
Mesta Chat is a privacy-focused web messaging platform featuring secure authentication, end-to-end encrypted messaging, peer-to-peer file transfer, an in-app full-screen camera system, an encrypted in-app location sharing system with interactive map previews, a WhatsApp-style message composer, stacked swipe-card Movements, and WebRTC calling. This release introduces an integrated in-app camera interface (photo and video modes, front/rear switching, flash controls, pre-send preview) accessible directly from the chat composer, and consolidates the OpenFreeMap-powered in-app location sharing workflow without launching external applications or exposing plaintext coordinates.

## 2. User & Usage Scenarios
- **General Users**:
  - Authenticate, participate in direct and group end-to-end encrypted chats, and transfer files peer-to-peer.
  - Launch an in-app full-screen camera directly from the chat composer to capture photos or record standard videos, preview captured media, and send directly to the active conversation.
  - Access a streamlined attachment menu via the Plus (+) button to send device attachments or open the in-app map modal.
  - Share current GPS coordinates, pick a manual point on an in-app OpenFreeMap view, or broadcast live location for predefined durations (15m, 1h, 8h) with in-chat previews, all secured by zero-knowledge end-to-end encryption.
  - Participate in 1-on-1 and group WebRTC calls across restrictive NAT environments using backend-generated TURN relay credentials.
- **Super Admins**:
  - Inspect platform metrics, manage user accounts, review security logs, and monitor TURN relay health and server readiness.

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
│   │   │   ├── Message Composer
│   │   │   │   ├── Plus (+) Attachment Button
│   │   │   │   ├── Text Input Field
│   │   │   │   ├── Camera Icon Button
│   │   │   │   ├── Microphone / Voice Recording Button
│   │   │   │   └── Dynamic Send Button
│   │   │   ├── In-App Full-Screen Camera Interface
│   │   │   │   ├── Photo & Video Mode Toggle
│   │   │   │   ├── Front / Rear Lens Switcher
│   │   │   │   ├── Flash Control (On / Off)
│   │   │   │   ├── Shutter & Record Controls (Start / Stop)
│   │   │   │   ├── Gallery Thumbnail & Picker Access
│   │   │   │   └── Media Pre-Send Preview & Confirm
│   │   │   ├── Attachment Action Menu (Location, Attachments)
│   │   │   ├── In-App Location Interface (MapLibre GL JS / OpenFreeMap)
│   │   │   │   ├── Current Location Sender
│   │   │   │   ├── Manual Map Point Picker
│   │   │   │   └── Live Location Session Manager (15m, 1h, 8h)
│   │   │   ├── Chat Message List (In-Chat Encrypted Map & Media Previews)
│   │   │   ├── P2P File Transfer System
│   │   │   └── Voice & Emoji Controls
│   │   ├── Find Friends Module
│   │   ├── Calls Module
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
- **Top Header**: Renders platform branding, notification indicator, and settings access.
- **Authentication**: Supports registration with username validation, email OTP verification, password login, and account recovery.

### 3.2 Chats Module: Composer, Camera & Location
- **Message Composer Layout & Toggling**:
  - **Layout**: Plus (+) button situated on the left, followed by the text input field, Camera icon situated immediately to the left of the Microphone button, and the Microphone button on the far right.
  - **Idle State (Empty Text Input)**: Displays Plus (+), Camera icon, and Microphone button.
  - **Active State (Text Entered)**: Hides Plus (+) and Camera icons; replaces the Microphone button with the Send button.
  - **Restoration**: Clearing the input field restores Plus (+), Camera, and Microphone buttons immediately.
  - **Voice Messages**: Preserves existing press-to-record voice message capabilities when the Microphone button is visible.
- **In-App Full-Screen Camera**:
  - **Activation**: Tapping the Camera icon in individual or group chats opens the in-app full-screen camera view without launching external camera applications.
  - **Modes**: Provides standard Photo mode and Video mode. Does not implement Video Note.
  - **Camera Controls**:
    - Switch between front and rear cameras.
    - Toggle flash state (On / Off) where hardware support is available.
    - Shutter button to capture a photo or start/stop video recording.
    - Integrated gallery preview thumbnail to open device media selection directly from the camera screen.
  - **Pre-Send Preview**: Displays captured photo or recorded video for user review with options to retake, cancel, or confirm and send directly to the active chat.
- **Attachment Menu**:
  - Tapping the Plus (+) button opens a dual-option action menu: [Location] and [Attachments].
  - Selecting [Attachments] opens the standard file and media picker.
- **In-App OpenFreeMap Location Flow**:
  - **In-App View**: Opens as an in-app full-screen view or in-app modal powered by MapLibre GL JS and OpenFreeMap vector tiles (https://tiles.openfreemap.org/styles/liberty). Never redirects to external browsers or third-party map applications.
  - **Current Location**: Fetches device GPS coordinates upon explicit user selection and sends an encrypted coordinate pin.
  - **Manual Location Picker**: Allows panning and zooming the in-app map to place a pin manually and send the selected coordinate.
  - **Live Location Sharing**: Supports sharing live coordinates for 15 minutes, 1 hour, or 8 hours with an explicit [Stop Sharing] button.
  - **In-Chat Map Previews**: Renders decrypted coordinates in an embedded map preview card inside the chat stream for both individual and group chats.

### 3.3 WebRTC Calls, Movements, & Admin Modules
- **Calls Module**: 1-on-1 and group WebRTC calls with adaptive layouts and backend TURN relay credentialing.
- **Movements Module**: Card stack feed with 24-hour expiration.
- **Super Admin Panel**: User management, audit logs, and TURN server health diagnostics.

## 4. Business Rules & Core Logic
1. **In-App Execution Guarantee**: Both camera capture and map rendering must operate entirely within Mesta Chat interfaces; at no point should the user be redirected to external system camera apps, native map applications, or external browser URLs.
2. **Zero Plaintext Coordinates & Mandatory E2EE**: All location payloads (static coordinates, manual pins, live location streams) and media payloads must be encrypted client-side using the existing Mesta Chat E2EE protocol before transmission. Database records must never store unencrypted coordinate fields.
3. **Explicit Permissions Handling**: Camera and GPS permissions must be requested only upon explicit user triggers (tapping the Camera icon, tapping Current Location, or initiating Live Location). If permission is denied, fallback guidance is displayed without crashing the active chat.
4. **Composer State Consistency**: The message composer must react dynamically to text input state changes without altering surrounding UI fonts, colors, padding, or theme styles.
5. **Live Location Termination**: Live location updates must immediately stop upon user tap on [Stop Sharing] or upon elapsed duration expiry (15m, 1h, 8h).

## 5. Exceptions & Boundary Cases

| Scenario | Condition | Handling |
| :--- | :--- | :--- |
| Camera Permission Denied | User denies camera access permissions | Display an in-app prompt explaining that camera access is required, offering an option to open device settings or cancel. |
| Camera Hardware Busy / Unavailable | Device camera is occupied by another process | Show an inline error message and allow returning to the chat composer or selecting media from gallery. |
| Video Recording Interruption | Device storage runs out or call incoming during recording | Finalize recorded portion gracefully, present pre-send preview, or prompt user if recording is unusable. |
| Location Permission Denied | User denies geolocation permission | Display an inline toast notice requesting GPS access; do not broadcast coordinates. |
| GPS Signal Timeout | Device fails to acquire GPS fix within timeout window | Prompt user to retry or switch to the in-app Manual Location picker. |
| Map Tile Server Unreachable | Tile server connectivity failure | Render fallback coordinate preview with retry option without interrupting chat messaging. |

## 6. Acceptance Criteria
1. The chat composer displays the Plus (+) button on the left, the Camera icon immediately to the left of the Microphone button, and the Microphone button on the right when text input is empty.
2. Entering text in the composer hides both Plus (+) and Camera icons and replaces the Microphone button with the Send button; clearing the text restores all original icons.
3. Tapping the Camera icon inside individual and group chats opens the in-app full-screen camera interface without launching external camera applications.
4. The in-app camera supports toggling between Photo and Video modes, switching front/rear lenses, toggling flash on/off, recording start/stop, and selecting media from the gallery preview thumbnail.
5. Photos captured and videos recorded via the in-app camera can be previewed and sent directly to the current chat.
6. Tapping Plus (+) -> [Location] opens an in-app OpenFreeMap modal via MapLibre GL JS without redirecting to external browser tabs or map apps.
7. Users can share Current Location, Manual Location, and Live Location (15m, 1h, 8h) with functional [Stop Sharing] controls in both individual and group chats.
8. All location coordinates and camera media are encrypted client-side via E2EE prior to transmission and render properly in the recipient chat stream.
9. Existing text messaging, voice messages, file attachments, Movements, and WebRTC calls continue to operate without regression.

## 7. Out of Scope (Current Release)
1. WhatsApp-style circular Video Notes (short hold-to-record circular video snippets).
2. Built-in photo filtering, stickers, doodle drawing tools, or advanced media editing inside the camera preview.
3. Third-party proprietary map API integrations (Google Maps, Mapbox commercial SDKs).
4. Turn-by-turn navigation routing inside the in-app map view.