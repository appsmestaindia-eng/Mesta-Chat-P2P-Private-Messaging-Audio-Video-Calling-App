# Requirements Document

## 1. Application Overview
Mesta Chat is a privacy-focused web messaging platform featuring secure authentication, end-to-end encrypted messaging, peer-to-peer file transfer, an in-app full-screen camera system, an encrypted in-app location sharing system with interactive map previews, a WhatsApp-style message composer, stacked swipe-card Movements, WebRTC calling, and message forwarding capabilities with anti-spam rate limits. This release introduces \"Mesta Peek\" (One-Time View), a native privacy feature enabling senders to transmit text messages, voice recordings, photos, videos, and documents that recipients can open exactly once. Mesta Peek integrates seamlessly into the existing E2EE architecture, enforcing single-access consumption on the backend and protecting sensitive ephemeral content across direct and group conversations.

## 2. User & Usage Scenarios
- **General Users (Senders)**:
  - Enable Mesta Peek mode on text messages, voice notes, photos, videos, or attached files prior to transmission.
  - Review content in a pre-send preview confirming One-Time View activation.
  - Cancel or revoke unread Mesta Peek items before recipients open them.
  - View real-time recipient status (Not Yet Viewed / Viewed) for dispatched Mesta Peek items.
- **General Users (Recipients)**:
  - Receive designated Mesta Peek message cards with a \"Tap to view once\" prompt.
  - Open and view the ephemeral content in a dedicated, secure viewer overlay.
  - Once viewed and closed, the item is permanently marked as consumed and cannot be reopened from chat history or another session/device.
  - In group chats, each authorized member receives independent single-view access.
- **Super Admins**:
  - Inspect system audit logs, rate limits, and server metrics without access to unencrypted content or one-time keys.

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
│   │   │   │   │   ├── Full-Screen Protected Content Container
│   │   │   │   │   ├── Text, Audio, Photo, Video, and Document Renderers
│   │   │   │   │   └── Close / Finish Button
│   │   │   │   ├── Single Message Actions (Reply, Forward, Delete, Revoke Peek)
│   │   │   │   └── Multi-Select Mode
│   │   │   │       ├── Message Selection Checkboxes
│   │   │   │       ├── Multi-Select Action Bar
│   │   │   │       └── Multi-Select Recipient Picker Modal
│   │   │   ├── Message Composer
│   │   │   │   ├── Plus (+) Attachment Button
│   │   │   │   ├── Text Input Field
│   │   │   │   ├── Mesta Peek Toggle Control
│   │   │   │   ├── Camera Icon Button
│   │   │   │   ├── Microphone / Voice Recording Button
│   │   │   │   └── Dynamic Send Button
│   │   │   ├── Pre-Send Media & Attachment Preview Modal
│   │   │   │   ├── Content Preview Area
│   │   │   │   ├── Mesta Peek Toggle Switch
│   │   │   │   └── Confirm Send / Cancel Actions
│   │   │   ├── In-App Full-Screen Camera Interface
│   │   │   ├── Attachment Action Menu (Location, Attachments)
│   │   │   ├── In-App Location Interface
│   │   │   └── P2P File Transfer System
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

### 3.2 Chats Module: Mesta Peek (One-Time View)
- **Supported Content Types**:
  - Text messages, voice recordings, captured/uploaded photos, recorded/uploaded videos, and attached documents/files.
- **Sender Workflow**:
  - **Activation Toggle**: Available directly in the message composer for text and voice, and within the pre-send preview modal for camera captures and file attachments.
  - **Pre-Send Confirmation**: Senders clearly see a visual badge confirming the message is configured as Mesta Peek before dispatch.
  - **Cancellation & Revocation**: Senders can cancel/revoke an unread Mesta Peek message from the message context menu, immediately invalidating access keys before the recipient opens it.
  - **Status Tracking**: The sender's chat bubble displays real-time delivery and view status (e.g., \"Not Yet Viewed\", or \"Viewed\" with timestamp; in groups, lists of members who have opened vs. pending).
- **Recipient Workflow & Card Presentation**:
  - **Mesta Peek Message Card**: Replaces inline content with a dedicated card displaying the Mesta Peek icon, content type label (Text, Voice, Photo, Video, File), and \"Tap to view once\" prompt.
  - **Secure Viewer Overlay**: Tapping an unconsumed card requests the one-time decryption payload and presents the content in a focused viewer modal. Platform-level screen protection (e.g., window security flags where supported) is engaged.
  - **Consumption & Invalidation**: Exiting or completing the viewer triggers immediate local cache purge and notifies the backend to mark the access token as consumed. The card transitions to \"Opened\" and cannot be clicked or triggered again.
- **Group Chat Handling**:
  - Each member in a group chat receives an independent encrypted access ticket.
  - Viewing status is tracked per recipient; viewing by one member does not mark the message as consumed for others.

### 3.3 Chats Module: Message Stream & Forwarding
- **Single & Multi-Select Forwarding**:
  - Users can select up to 5 standard messages and forward to up to 5 recipients per action.
  - Forward actions are capped at 5 per rolling 1-hour window.
  - **Mesta Peek Forwarding Restriction**: Mesta Peek messages are strictly non-forwardable.

### 3.4 Chats Module: Composer, Camera & Location
- **Message Composer**: Plus (+) attachment button, text input, Mesta Peek toggle, camera launcher, voice recording button, and dynamic send button.
- **In-App Camera**: Photos and videos with lens flip, flash toggle, and pre-send preview with Mesta Peek activation.
- **Location & File Transfer**: OpenFreeMap location sharing (current, manual, live) and peer-to-peer file transfer.

### 3.5 WebRTC Calls, Movements, & Admin Modules
- **Calls Module**: 1-on-1 and group WebRTC calls with TURN relay.
- **Movements Module**: Card stack feed with 24-hour expiration.
- **Super Admin Panel**: User management, rate-limiting audit logs, and system health.

## 4. Business Rules & Core Logic
1. **One-Time Access Enforcement**: Ephemeral authorization tokens are validated server-side. Once the backend records a successful access/view event for a given user and message ID, all subsequent decryption requests for that token are permanently rejected.
2. **No Persistent Client Storage**: Content retrieved during a Mesta Peek view session is stored strictly in volatile memory and purged immediately upon closing the viewer or navigating away.
3. **No Public Storage URLs**: Media and file payloads for Mesta Peek are encrypted client-side prior to storage and accessible only through authenticated, recipient-authorized endpoints with ephemeral token exchange.
4. **Concurrent Multi-Device Prevention**: If an account is logged in across multiple sessions/devices, opening a Mesta Peek message on one device claims the one-time token immediately via an atomic server lock, preventing concurrent opening on other devices.
5. **Group Viewing Isolation**: In group conversations, message keys are individually wrapped per group member. Each recipient's consumption lifecycle is independent and tracked separately.
6. **Sender Pre-Open Revocation**: If a sender revokes a Mesta Peek item before a recipient opens it, the server immediately marks the recipient's token as revoked, preventing any subsequent viewing.
7. **E2EE Architecture Continuity**: Mesta Peek relies directly on the existing Mesta Chat end-to-end encryption pipeline without introducing parallel or separate cryptography protocols.
8. **Platform Screen Protection**: Enables available platform-level screen capture and recording protection flags while the Mesta Peek viewer is active, with no claims of absolute hardware-level guarantees.
9. **Forwarding Prohibition**: Mesta Peek items cannot be forwarded, quoted, or included in multi-select forwarding batches.
10. **Theme & Branding Consistency**: Mesta Peek UI cards, badges, and viewers must strictly adhere to Mesta Chat typography, colors, and layout guidelines.

## 5. Exceptions & Boundary Cases

| Scenario | Condition | Handling |
| :--- | :--- | :--- |
| Replay / Second Open Attempt | Recipient attempts to tap an already opened Mesta Peek card | Reject request, maintain \"Opened\" card state, and display notice that one-time view has expired. |
| Concurrent Multi-Device Open | User attempts to open the same Peek message simultaneously on two active devices | Server grants access to the first received atomic request; the second request is immediately rejected with an \"Already opened on another device\" notice. |
| Revoked Prior to Viewing | Recipient taps card after sender triggered cancellation | Inform recipient that the sender has revoked the one-time message and disable the card. |
| Connection Drop During View | Network disconnects while content is currently being viewed in overlay | Allow user to finish viewing current in-memory content; mark message as consumed locally and synchronize consumption to backend upon reconnection. |
| Mesta Peek Forward Attempt | User enters multi-select mode on message list containing Peek items | Checkboxes on Mesta Peek messages are disabled with a tooltip indicating one-time items cannot be forwarded. |

## 6. Acceptance Criteria
1. Senders can enable Mesta Peek for text messages, voice notes, photos, videos, and documents from both direct composer controls and pre-send preview dialogs.
2. A clear preview is displayed to the sender confirming Mesta Peek activation before transmission.
3. Recipients receive a distinct Mesta Peek message card displaying \"Tap to view once\" for unopened items.
4. Tapping an unopened card loads and presents the text, audio, photo, video, or file in the secure viewer overlay.
5. Exiting the viewer overlay permanently transitions the card to an opened state and purges decrypted content from memory.
6. Backend server-side validation strictly enforces single-access redemption, rejecting any subsequent token requests from the same or other devices.
7. In group conversations, viewing a Mesta Peek message records consumption solely for the viewing member while remaining available for unviewed members.
8. Senders can successfully cancel and revoke unopened Mesta Peek items, preventing recipients from accessing them.
9. Senders receive accurate real-time status updates reflecting whether recipients have viewed the content.
10. Existing standard messaging, multi-select forwarding with hourly rate limits, camera, location, and WebRTC calls remain fully operational without regressions.

## 7. Out of Scope (Current Release)
1. Timed auto-destruct timers for standard persistent chat messages.
2. Hardware-level screenshot blocking on unsupported browser platforms.
3. Exporting or saving Mesta Peek media directly to local disk.
4. Scheduled or delayed Mesta Peek transmission.