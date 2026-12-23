# Requirements Document

## 1. Application Overview
Mesta Chat is a privacy-focused web messaging platform featuring secure authentication, end-to-end encrypted messaging, peer-to-peer file transfer, an encrypted location sharing system with interactive map previews, a WhatsApp-style message composer, a stacked swipe-card Movements experience, and WebRTC calling with adaptive group layouts, active speaker detection, and resilient ICE/TURN server configuration. This release integrates interactive OpenFreeMap map rendering via MapLibre GL JS and end-to-end encrypted static and live location sharing into individual and group chats without third-party proprietary mapping APIs or plaintext coordinate exposure.

## 2. User & Usage Scenarios
- **General Users**:
  - Authenticate, engage in direct and group end-to-end encrypted chats, and transfer files peer-to-peer.
  - Access a streamlined attachment menu via a dedicated Plus (+) button to send device attachments or access location sharing.
  - Share current GPS location, pick a manual point on an interactive map, or broadcast live location for predefined durations (15 minutes, 1 hour, 8 hours) with recipient map previews, all secured by zero-knowledge end-to-end encryption.
  - Participate in 1-on-1 and group WebRTC calls across restrictive NAT environments using backend-generated TURN relay credentials.
- **Super Admins**:
  - Inspect platform metrics, manage user accounts, review security logs, and monitor TURN relay health and server readiness without exposing permanent secrets.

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
│   │   │   ├── Message Composer (WhatsApp-Style Icon Toggling)
│   │   │   ├── Attachment Action Menu (Location, Attachments)
│   │   │   ├── Location Sharing Interface (MapLibre GL JS / OpenFreeMap)
│   │   │   │   ├── Current Location Sender
│   │   │   │   ├── Manual Map Point Picker
│   │   │   │   └── Live Location Session Manager (15m, 1h, 8h)
│   │   │   ├── Chat Message List (In-Chat Encrypted Map Previews)
│   │   │   ├── P2P File Transfer System
│   │   │   └── Voice & Emoji Controls
│   │   ├── Find Friends Module
│   │   ├── Calls Module
│   │   │   ├── Two-Person Video Call Layout
│   │   │   ├── Adaptive Group Video Grid
│   │   │   ├── Active Speaker Indicators & Controls
│   │   │   ├── Network Diagnostics & Alerts
│   │   │   └── WebRTC Candidate & Connection Diagnostics
│   │   ├── Movements Module (Stacked Swipe Cards, Camera/Gallery, Expiration)
│   │   └── Profile Module
│   ├── Notification Center
│   └── Settings Module
└── 4. Super Admin Panel
    ├── User Management
    ├── Security & Audit Logs
    ├── Reports & Moderation
    └── System & Configuration
        ├── Platform Settings
        ├── Legacy Key Management (turn_servers, ice_fallback_servers)
        └── Production TURN Status & Health Diagnostic Summary
```

### 3.1 Authentication & Top Header
- **Top Header**: Renders platform branding, notification indicator, and settings access.
- **Authentication**: Supports registration with username validation, email OTP verification, password login, and account recovery.

### 3.2 Chats Module & Location Sharing
- **WhatsApp-Style Message Composer**:
  - **Idle State (Empty Text Input)**: Displays the Plus (+) button on the left and the Camera icon on the right, alongside the Microphone voice-recording button.
  - **Active State (Text Entered)**: Hides both Plus (+) and Camera icons immediately; displays the Send button in place of the primary action.
  - **State Restoration**: Clearing the text input restores the Plus (+) and Camera icons instantly without altering composer layout, fonts, or styling.
- **Attachment Menu**:
  - Tapping the Plus (+) button opens a dual-option action menu:
    1. **Location**: Launches the Map and Location Sharing modal.
    2. **Attachments**: Triggers the existing file and media gallery picker.
- **Map & Location Sharing Interface**:
  - **Map Engine**: Uses MapLibre GL JS styled with OpenFreeMap vector tiles (https://tiles.openfreemap.org/styles/liberty). Does not invoke Google Maps APIs or billable map services.
  - **Current Location**: Fetches device GPS coordinates using browser/device geolocation permissions and shares an encrypted static coordinate pin.
  - **Manual Location Picker**: Allows the user to pan/zoom the map, position a pinpoint marker manually, and send the selected coordinate.
  - **Live Location Sharing**:
    - Configurable duration options: 15 minutes, 1 hour, or 8 hours.
    - Actively streams updated coordinates through the encrypted channel while active.
    - Provides an explicit [Stop Sharing] control visible both in the chat bubble and the session manager.
- **Chat Location Previews**:
  - Renders decrypted coordinates inside an embedded static MapLibre map preview within the chat message stream for both individual and group conversations.
  - Displays live location status, active participant markers, and time remaining for active live location broadcasts.
- **P2P File Transfer & Media**: Preserves existing file, image, audio, video, document, and voice-recording capabilities.

### 3.3 WebRTC Calls, Movements, & Admin Modules
- **Calls Module**: 1-on-1 floating picture-in-picture, adaptive grid for groups, ICE configuration resolver with dynamic TURN relay credentials, and connection candidate diagnostics.
- **Movements Module**: Vertical card stack feed with 24-hour expiration, segmented progress, and viewer lists.
- **Super Admin Panel**: User and security management, platform settings, and sanitized TURN server readiness dashboard.

## 4. Business Rules & Core Logic
1. **Zero Plaintext Coordinates & Mandatory E2EE**: All location payloads (latitude, longitude, custom location labels, accuracy, and live location coordinate streams) must be encrypted client-side using the existing Mesta Chat E2EE protocol prior to transmission. Database records must never store unencrypted coordinate fields.
2. **Group Location Encryption**: Group chat location messages must use existing group ratchet/key distribution mechanisms so that only authorized group members can decrypt and render coordinates.
3. **Map Tile Isolation**: OpenFreeMap tiles are used strictly for visual rendering via MapLibre GL JS on the client side. No user identifiers, GPS coordinates, or chat metadata may be appended to tile requests.
4. **Explicit Geolocation Permissions**: Geolocation retrieval must only occur after explicit user interaction (selecting Current Location or initiating Live Location). No background location tracking without an active live session.
5. **Live Location Expiration & Termination**: Live location updates must terminate immediately upon manual cancellation by the sender or upon expiration of the chosen duration (15m, 1h, 8h).
6. **Single ICE Authority & Secret Isolation**: Backend Edge Functions generate ephemeral TURN credentials; permanent secrets must never be exposed to client bundles or public endpoints.
7. **Composer Input Reactivity**: The composer's input state directly drives icon visibility: `isInputEmpty === true` renders Plus and Camera; `isInputEmpty === false` hides them and renders the Send button.

## 5. Exceptions & Boundary Cases

| Scenario | Condition | Handling |
| :--- | :--- | :--- |
| Location Permission Denied | User denies browser or device GPS permission | Display an inline toast notification requesting location permissions; do not broadcast coordinates. |
| GPS Signal Timeout / Unavailable | Device cannot acquire a valid GPS fix within timeout window | Prompt user to retry or switch to Manual Location selection on the map. |
| Live Location Session Expiry | Active sharing duration (15m, 1h, 8h) reaches zero | Automatically terminate background GPS polling and update chat bubble to [Live location ended]. |
| Offline During Live Location | Network drops while live location is active | Pause outgoing coordinate updates; resume transmission upon network reconnection if duration has not expired. |
| OpenFreeMap Tile Fetch Error | Network error or tile server unreachable | Render fallback grid with error notice and display raw decrypted coordinates in copyable format without crashing chat. |
| Unauthorized Group Member Key Missing | User removed from group attempts to read location message | Decryption fails gracefully; message remains unreadable without valid group cryptographic keys. |

## 6. Acceptance Criteria
1. In both individual and group chats, the message composer displays the Plus (+) and Camera icons when text input is empty, and swaps them for the Send button when text is entered.
2. Tapping the Plus (+) button opens an attachment menu containing exactly two options: [Location] and [Attachments].
3. Selecting [Attachments] opens the existing file/gallery picker without regression to existing document, image, or video sharing.
4. Selecting [Location] opens the MapLibre GL JS map styled with `https://tiles.openfreemap.org/styles/liberty` without making any requests to Google Maps APIs.
5. Users can successfully send their Current Location, select and send a Manual Location on the map, and initiate Live Location sharing for 15 minutes, 1 hour, or 8 hours.
6. Active live location broadcasts can be stopped immediately via the [Stop Sharing] button.
7. All location coordinates and updates are encrypted before transmission and decrypted only on recipient devices using the existing E2EE architecture.
8. Location messages render an interactive or static map preview tile directly inside the chat feed for authorized participants.
9. WebRTC calling, TURN relay diagnostics, P2P file transfers, and Movements continue to function without regression.

## 7. Out of Scope (Current Release)
1. Integration with Google Maps API, Mapbox commercial services, or proprietary location SDKs.
2. Turn-by-turn navigation or routing directions inside the map view.
3. Continuous background location tracking outside of active live location sharing sessions.
4. Geofencing alerts or proximity notifications between chat participants.