# Requirements Document

## 1. Application Overview
Mesta Chat is a privacy-focused web messaging platform featuring secure authentication, end-to-end encrypted messaging, peer-to-peer file transfer, an in-app full-screen camera system, an encrypted in-app location sharing system with interactive map previews, a WhatsApp-style message composer, stacked swipe-card Movements, WebRTC calling, and message forwarding capabilities. This release integrates multi-select message forwarding with anti-spam rate limiting alongside the existing single-message forward flow, enabling users to select and forward multiple messages to multiple recipients within strictly enforced hourly limits without disrupting existing UI design, styling, or core chat features.

## 2. User & Usage Scenarios
- **General Users**:
  - Authenticate, participate in direct and group end-to-end encrypted chats, and transfer files peer-to-peer.
  - Select multiple messages via multi-select checkboxes within the message stream and forward up to 5 messages simultaneously to up to 5 recipients (individual contacts or chats) in a single action.
  - Continue using the standard single-message forward action as previously available.
  - Receive clear notifications and blocks when attempting to exceed the anti-spam rate limit of 5 forward actions per hour.
  - Launch an in-app full-screen camera from the composer, share in-app OpenFreeMap locations, and conduct WebRTC calls.
- **Super Admins**:
  - Inspect platform metrics, manage user accounts, review security and rate-limiting audit logs, and monitor server health.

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
│   │   │   │   ├── In-Chat Encrypted Map & Media Previews
│   │   │   │   ├── Single Message Actions (Reply, Forward, Delete)
│   │   │   │   └── Multi-Select Mode
│   │   │   │       ├── Message Selection Checkboxes
│   │   │   │       ├── Multi-Select Action Bar (Forward, Cancel)
│   │   │   │       └── Multi-Select Recipient Picker Modal (Max 5 Recipients)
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

### 3.2 Chats Module: Message Stream & Forwarding
- **Single Message Forwarding**:
  - Preserves existing single-message forward action via message context menu without alterations.
- **Multi-Select Message Forwarding**:
  - **Multi-Select Trigger**: Users can activate multi-select mode from the conversation action menu or long-press/context action on a message.
  - **Selection Checkboxes**: In multi-select mode, checkboxes appear beside each message in the message list.
  - **Selection Constraint**: Users can select a maximum of 5 messages at a time. Once 5 messages are selected, additional checkboxes are disabled until a selection is cleared.
  - **Multi-Select Action Bar**: Displays selected count, a [Forward] button, and a [Cancel] button to exit selection mode.
  - **Recipient Selection**: Tapping [Forward] opens a recipient picker modal allowing the user to select up to 5 target conversations or contacts.
  - **Execution**: Confirming the forward re-encrypts and dispatches the selected batch of messages to each chosen recipient.
- **Anti-Spam & Rate Limiting**:
  - Each completed forward action (whether single or multi-select) counts as 1 forward action against the user quota.
  - Limits users to a maximum of 5 forward actions per rolling 1-hour window.
  - When the limit is reached, forwarding is blocked and an informational notice is displayed indicating that the hourly forward quota has been exhausted and stating when the window resets.

### 3.3 Chats Module: Composer, Camera & Location
- **Message Composer Layout & Toggling**:
  - **Layout**: Plus (+) button on the left, followed by the text input field, Camera icon immediately to the left of the Microphone button, and Microphone button on the far right.
  - **Idle State**: Displays Plus (+), Camera icon, and Microphone button.
  - **Active State**: Hides Plus (+) and Camera icons; replaces Microphone with Send button.
  - **Restoration**: Clearing input restores Plus (+), Camera, and Microphone buttons.
- **In-App Full-Screen Camera**:
  - In-app photo and standard video capture with front/rear switching, flash toggling, shutter controls, gallery thumbnail picker, and pre-send preview confirmation.
- **Attachment Menu & Location**:
  - Plus (+) menu options for [Location] and [Attachments].
  - In-app OpenFreeMap view powered by MapLibre GL JS supporting Current Location, Manual Point Picker, Live Location (15m, 1h, 8h), and in-chat map previews.

### 3.4 WebRTC Calls, Movements, & Admin Modules
- **Calls Module**: 1-on-1 and group WebRTC calls with TURN relay credentialing.
- **Movements Module**: Card stack feed with 24-hour expiration.
- **Super Admin Panel**: User management, security logs, moderation, and system diagnostics.

## 4. Business Rules & Core Logic
1. **Forwarding Batch Limits**: A user cannot select more than 5 messages in a single multi-select session, and cannot pick more than 5 destination recipients per forward action.
2. **Rate Limit Window**: Forward actions are capped at 5 per user per rolling 1-hour window. Both single-message forwards and multi-message batch forwards consume 1 unit of the forward quota.
3. **Rate Limit Enforcement**: When the hourly quota of 5 forward actions is exhausted, the forward action is strictly blocked on both client and server, displaying a clear prompt with the remaining reset duration.
4. **End-to-End Encryption Preservation**: Forwarded content must be re-encrypted client-side for each selected recipient using the recipient's public key before transmission.
5. **Single-Message Forward Parity**: Single-message forward flows must remain fully functional and adhere to the same 5-forwards-per-hour rate limit policy.
6. **UI & Theme Invariance**: Integrating multi-select checkboxes, action bars, and recipient selectors must strictly adhere to existing chat styling, typography, colors, padding, and icons without breaking current layout designs.

## 5. Exceptions & Boundary Cases

| Scenario | Condition | Handling |
| :--- | :--- | :--- |
| Message Limit Exceeded | User attempts to check a 6th message | Prevent selection and display an inline toast indicating the 5-message limit. |
| Recipient Limit Exceeded | User attempts to select a 6th recipient in forward picker | Prevent selection and show an inline alert stating maximum 5 recipients allowed. |
| Rate Limit Reached | User attempts 6th forward within a 1-hour window | Block the forward submission and display a prompt stating the hourly limit (5 forwards/hour) is reached with remaining cooldown time. |
| Network Failure During Batch Forward | Connection drops midway through multi-recipient dispatch | Display failed delivery status for unreached recipients with an option to retry without consuming additional quota for completed recipients. |
| Empty Message Selection | All selected messages are unselected in multi-select mode | Disable the forward action button until at least 1 message is selected. |

## 6. Acceptance Criteria
1. Multi-select mode can be toggled in any individual or group conversation, displaying checkboxes beside chat messages.
2. Users can select between 1 and 5 messages simultaneously in multi-select mode, with selections strictly capped at 5.
3. Initiating a multi-select forward presents a recipient picker allowing selection of up to 5 individual contacts or group chats.
4. Confirming the forward dispatches all selected messages to all chosen recipients with end-to-end encryption intact.
5. Existing single-message forwarding continues to operate without modification.
6. Forward actions are tracked against an anti-spam rate limit of 5 forward operations per user per hour.
7. Reaching the rate limit of 5 forwards per hour completely blocks subsequent forward attempts and displays a clear message indicating the limit and reset status.
8. Existing chat layout, typography, colors, attachments, camera, location sharing, voice messages, and WebRTC calls function normally without visual or functional regressions.

## 7. Out of Scope (Current Release)
1. Bulk editing or multi-select deletion of messages.
2. Forwarding messages across external platforms or outside Mesta Chat.
3. Automated scheduled forwarding or auto-forwarding rules.
4. WhatsApp-style circular Video Notes.