# Requirements Document

## 1. Application Overview
Mesta Chat is a privacy-focused web messaging platform featuring secure authentication, end-to-end encrypted messaging, peer-to-peer file transfer, an in-app full-screen camera system, encrypted location sharing with interactive map previews, WebRTC desktop and mobile calling, single-view ephemeral messaging (Mesta Peek), and responsive chat interfaces. This release updates message action interactions across device viewports and introduces a comprehensive Chat Background Theming system. The update removes three-dot message action buttons on mobile and tablet viewports in favor of native long-press gesture handling while preserving the desktop hover/click three-dot menu. Additionally, users can personalize chat backgrounds using solid colors, built-in theme presets, or custom uploaded images, accompanied by a live preview with mock message bubbles and configurable application scopes (current chat, all individual chats, all group chats, or all chats).

## 2. User & Usage Scenarios
- **Mobile & Tablet Messaging Users**:
  - Navigate conversation threads with clean message bubble layouts without per-message three-dot buttons.
  - Long-press any message bubble to trigger the context action menu (Reply, Forward, Delete, Revoke Peek, Copy).
- **Desktop Messaging Users**:
  - Access message action menus directly via the persistent or hover three-dot menu icon adjacent to each message bubble.
- **Users Customizing Chat Backgrounds**:
  - Open chat wallpaper/background settings from individual/group chat headers or global application settings.
  - Choose between preset solid colors, curated built-in graphical themes, or upload a custom image file from their local device.
  - Preview the selected background live behind sample incoming and outgoing message bubbles to evaluate visual aesthetics and text contrast.
  - Choose the application scope when applying: \"Only this chat\", \"All individual chats\", \"All group chats\", or \"All chats (individual and group)\".
  - Retain customized backgrounds across sessions and device restarts without affecting other participants' chat views.
- **Desktop Calling Users & Super Admins**:
  - Maintain full access to widescreen WebRTC calling layouts, in-call controls, ephemeral messaging, and administrative management.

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
│   │   │   ├── Chat Conversation View
│   │   │   │   ├── Chat Header (Title, Presence, Call Actions, Chat Theme/Wallpaper Option)
│   │   │   │   ├── Dynamic Chat Background Canvas
│   │   │   │   ├── Chat Message List
│   │   │   │   │   ├── Standard Encrypted Messages & Media
│   │   │   │   │   ├── Mesta Peek Message Cards
│   │   │   │   │   ├── Desktop Message Three-Dot Action Trigger (Desktop Viewports Only)
│   │   │   │   │   ├── Long-Press Context Action Sheet (Mobile & Tablet Viewports)
│   │   │   │   │   └── Single / Multi-Select Message Actions
│   │   │   │   ├── Message Composer
│   │   │   │   └── Pre-Send Media Preview Modal
│   │   │   ├── Chat Background Customizer (Modal / View)
│   │   │   │   ├── Background Source Selector
│   │   │   │   │   ├── Solid Color Palette
│   │   │   │   │   ├── Built-In Theme Gallery
│   │   │   │   │   └── Custom Image Upload Button
│   │   │   │   ├── Live Interactive Chat Preview
│   │   │   │   │   ├── Dynamic Background Render
│   │   │   │   │   ├── Sample Incoming & Outgoing Message Bubbles
│   │   │   │   │   └── Contrast / Readability Validation
│   │   │   │   ├── Action Controls (Cancel, Apply)
│   │   │   │   └── Scope Selection Dialog
│   │   │   │       ├── Option: Only this chat
│   │   │   │       ├── Option: All individual chats
│   │   │   │       ├── Option: All group chats
│   │   │   │       └── Option: All chats (individual and group)
│   │   │   ├── In-App Full-Screen Camera Interface
│   │   │   ├── In-App Location Interface
│   │   │   └── P2P File Transfer System
│   │   ├── Find Friends Module
│   │   ├── Calls Module
│   │   │   ├── Desktop Call Stage (Desktop Viewports Only)
│   │   │   └── Mobile / Tablet Calling Interface
│   │   ├── Movements Module
│   │   └── Profile Module
│   ├── Notification Center
│   └── Settings Module (Includes Global Chat Wallpaper Preferences)
└── 4. Super Admin Panel
    ├── User Management
    ├── Security & Audit Logs
    ├── Reports & Moderation
    └── System & Configuration
```

### 3.1 Chat Message Action Interaction by Viewport
- **Mobile and Tablet Viewports**:
  - Three-dot menu icons beside message bubbles are removed from the message stream.
  - Triggering a long-press gesture on any message bubble opens the message context action menu (Reply, Forward, Delete, Revoke Peek, Copy).
  - Message layout, spacing, and bubble rendering remain clean and uncluttered.
- **Desktop Viewports**:
  - The three-dot action menu trigger remains visible on hover or inline next to each message bubble as currently implemented.
  - Clicking the three-dot menu opens the standard context action dropdown.

### 3.2 Chat Background Customizer
- **Access Points**:
  - Chat Header Menu: Customizes background starting from the active conversation context.
  - Settings Module: Provides a global entry point to manage default chat wallpaper presets.
- **Background Source Selection**:
  - **Solid Colors**: Curated selection of neutral, dark, and vibrant background shades.
  - **Built-In Themes**: High-resolution curated patterns, textures, and gradient wallpapers.
  - **Custom Image Upload**: File picker enabling upload of personal images from the user's device storage.
- **Live Chat Preview**:
  - Displays a realistic mock conversation showing the selected background behind sample incoming and outgoing message bubbles.
  - Validates that text, timestamps, read receipts, and bubble borders maintain high legibility and contrast.
  - Provides **Cancel** (reverts unsaved selections and dismisses customizer) and **Apply** buttons.
- **Application Scope Selection Dialog**:
  - Triggered upon clicking **Apply** in the customizer.
  - Prompts: \"Where would you like to apply this background?\" with four distinct options:
    - **Only this chat**: Applies the selected background strictly to the current conversation channel.
    - **All individual chats**: Updates all 1-to-1 direct messaging threads.
    - **All group chats**: Updates all group conversation threads.
    - **All chats (individual and group)**: Sets the selected background as the universal chat background across all conversations.
  - Confirms selection and immediately updates the active chat canvas.

### 3.3 Core Platform Modules
- **Authentication & Header**: Account registration, OTP validation, and global header controls.
- **Desktop Calling & Mesta Peek**: Widescreen calling stage on desktop viewports and one-time view ephemeral messaging.
- **Location & File Transfer**: Interactive map location sharing and P2P file transfers.
- **Super Admin**: Administrative auditing, user moderation, and platform health monitoring.

## 4. Business Rules & Core Logic
1. **Viewport-Specific Message Menu Rule**: The three-dot icon is strictly hidden on mobile and tablet viewport breakpoints, relying solely on long-press touch gestures for message actions. Desktop viewports must retain the three-dot menu icon without layout regression.
2. **Client-Side Theme Isolation**: Custom background choices are purely client-side user preferences. Applying or changing a chat background does not modify the background theme for other conversation participants.
3. **Scope Inheritance and Override Hierarchy**:
   - When \"Only this chat\" is selected, a channel-specific override key is stored for that specific chat ID.
   - When \"All individual chats\" or \"All group chats\" is selected, the corresponding category-level default is updated, overriding standard defaults.
   - When \"All chats (individual and group)\" is selected, the global wallpaper preference is updated, clearing or updating default fallbacks.
   - Channel-specific overrides take precedence over category defaults, which take precedence over global defaults.
4. **Local Persistence**: User wallpaper selections, custom image data references, and scope mappings must be persisted in local client storage so preferences remain intact across application restarts, refreshes, and app launches.
5. **Text & Bubble Contrast Preservation**: Message bubble colors, text colors, and font styles remain consistent with Mesta Chat branding. Custom backgrounds render beneath message bubbles with appropriate backdrop constraints to ensure content readability.
6. **Cross-Platform Compatibility**: Custom background selection, image upload, live preview, and scope application must function consistently across Android browsers, mobile browsers, tablet viewports, and desktop environments.

## 5. Exceptions & Boundary Cases

| Scenario | Condition | Handling |
| :--- | :--- | :--- |
| Unsupported Custom Image Format | User uploads an unsupported or corrupted image file | Display an error toast stating the file could not be loaded; keep the previous background selection in preview. |
| Large Image File Selected | User selects a high-resolution image | Automatically optimize and scale the image client-side prior to storing to ensure smooth rendering and fast load times. |
| Low Contrast Custom Image | User uploads a very bright or visually noisy image | Apply a subtle semi-transparent background overlay scrim behind message bubbles to maintain text readability. |
| Storage Space Exhaustion | Local storage quota exceeded when saving custom image | Prompt a notification indicating storage limit reached and suggest choosing a solid color or built-in theme. |
| Scope Dialog Dismissal | User closes or clicks outside the scope selection prompt | Cancel the application step without modifying existing chat backgrounds. |

## 6. Acceptance Criteria
1. On mobile and tablet screen sizes, no three-dot menu icon is displayed beside message bubbles, and long-pressing a message bubble reliably opens the context action menu.
2. On desktop screen sizes, the three-dot menu icon remains accessible on/beside each message bubble.
3. Users can access the Chat Background Customizer and select from solid colors, built-in themes, or upload a custom image from their local device.
4. The customizer displays a live preview showing realistic incoming and outgoing message bubbles rendered over the selected background.
5. Clicking Apply presents the prompt \"Where would you like to apply this background?\" with all four choices: \"Only this chat\", \"All individual chats\", \"All group chats\", and \"All chats (individual and group)\".
6. Selecting any scope option correctly applies the background to the designated conversation(s) immediately.
7. Chat background changes are strictly local to the user and do not affect the conversation views of remote chat participants.
8. Custom chat background preferences persist reliably across browser restarts and page reloads.
9. Chat text, timestamps, and message bubbles remain legible across all supported background themes.
10. Background customisation and viewport-specific message interactions function seamlessly across Mobile, Tablet, Android, and Desktop platforms without impacting existing calling, messaging, or Mesta Peek features.

## 7. Out of Scope (Current Release)
1. Animated GIF or live video stream chat backgrounds.
2. AI-generated custom chat background generators.
3. Per-message bubble color and font customization.
4. Shared or synchronized chat wallpapers between conversation participants.
5. Automatic scheduled wallpaper switching based on time of day.