# Requirements Document

## 1. Application Overview
Mesta Chat is a privacy-focused web messaging platform featuring secure authentication, end-to-end encrypted messaging, peer-to-peer file transfer, a stacked swipe-card Movements experience for photos and videos, and WebRTC calling with adaptive group layouts, active speaker detection, draggable picture-in-picture modes, and resilient ICE server fallback configuration. This release integrates production-grade TURN relay credentials via secure backend edge generation, supporting UDP/TCP/TLS relays, administrative status inspection without secret leakage, and real-time WebRTC statistics verification to reliably traverse symmetric and carrier-grade NAT (CGNAT) networks on desktop and mobile environments.

## 2. User & Usage Scenarios
- **General Users**: Register and authenticate, engage in direct and group encrypted chats, share files peer-to-peer, view and publish Movements updates, and participate in 1-on-1 and group WebRTC calls that reliably connect through secure TURN relays when direct peer connections fail across cellular or restrictive symmetric NAT networks.
- **Super Admins**: Inspect platform metrics, manage user accounts, review security logs, and monitor TURN relay health and server readiness via the admin settings panel without exposing underlying permanent secrets or credentials to client bundles.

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
│   │   ├── Chats Module (Direct & Group Conversations, P2P File Transfer, Emoji System)
│   │   ├── Find Friends Module
│   │   ├── Calls Module
│   │   │   ├── Two-Person Video Call Layout
│   │   │   ├── Adaptive Group Video Grid
│   │   │   ├── Active Speaker Indicators & Controls
│   │   │   ├── Network Diagnostics & Alerts
│   │   │   └── WebRTC Candidate & Connection Diagnostics (Relayed vs Direct Statistics)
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

### 3.2 User Application Modules
- **Chats & P2P File Transfer Module**:
  - Direct and group conversation channels with end-to-end encryption and rich media support.
  - P2P file transfer utilizing the centralized ICE configuration resolver, supporting fallback to TURN relays.
- **Find Friends Module**: Exact username discovery and direct contact addition.
- **Movements Module**: Vertical card stack feed for photo and video updates with 24-hour expiration, segmented progress tracking, and viewer lists.
- **Calls Module**:
  - **Layout & Controls**: 1-on-1 floating picture-in-picture tile and adaptive grid layouts for group sessions.
  - **Unified ICE Integration**: Pre-call retrieval of sanitized ICE server configurations, combining default STUN, legacy platform settings, and dynamic backend-generated ephemeral TURN credentials.
  - **Protocol Support**: Connects over UDP, TCP, and TLS/TURNS transports where supported by the provider.
  - **WebRTC Connection Statistics & Verification**: Captures active ICE candidate pair types from WebRTC getStats data to verify whether a connection is direct (host/srflx) or relayed (relay), enabling diagnostics without disrupting active streams.
  - **Network Diagnostics & Alerts**: Displays actionable diagnostic alerts if peer connections fail due to restrictive firewall/NAT barriers when no relays are available.

### 3.3 Settings & Super Admin Modules
- **Settings Module**: Account details, session management, and privacy toggles.
- **Super Admin Panel - System & Configuration**:
  - Retains backward-compatible management for `turn_servers` and `ice_fallback_servers` keys in platform settings.
  - **TURN Status Dashboard**: Reports usable relay server counts, transport protocol availability (UDP/TCP/TLS), and configuration completeness without ever rendering or exposing permanent backend secrets.
  - Validates and sanitizes ICE server configurations, flagging malformed or incomplete entries.

## 4. Business Rules & Core Logic
1. **Zero Secret Leakage in Client Code**: Permanent TURN secrets, authentication keys, and provider root tokens must strictly reside in secure backend storage / Supabase Edge Functions environment configurations and must never be exposed to frontend code, bundles, or public repository files.
2. **Ephemeral Credential Generation & Caching**: Where TURN providers require time-limited tokens or HMAC-SHA1 signatures (e.g., coturn/Cloudflare/Twilio/Xirsys), credentials must be generated server-side via authenticated Edge Functions with appropriate expiry windows and refreshed prior to expiration.
3. **Single ICE Authority Preservation**: The centralized ICE resolver (`src/lib/iceServers.ts`) remains the exclusive source of truth for 1:1 calls, group calls, and P2P file transfers. Dynamic server-provided TURN credentials must merge transparently with default Google STUN servers and legacy settings keys.
4. **Backward Compatibility**: Existing database records in `platform_settings` under `turn_servers` and `ice_fallback_servers` must continue to be parsed, validated, and merged into the active candidate list.
5. **Multi-Transport Relay Support**: ICE configurations must supply UDP, TCP, and TLS (port 443/5349) TURN URLs to maximize traversal through enterprise firewalls and restrictive cellular carrier proxies.
6. **Cellular Relay Preference**: When mobile or cellular network conditions are detected on client devices, the ICE resolver must prioritize TURN relay candidates to expedite connection establishment across symmetric NAT / CGNAT.
7. **Pre-Call ICE Readiness**: Peer connection creation must always await the resolution of ICE configurations before initiating signaling or candidate gathering.
8. **Relay Verification via WebRTC Stats**: The application must extract selected candidate pair details from WebRTC `getStats()` to distinguish between local, server-reflexive, and relay candidates for testing and diagnostic verification.
9. **Admin Security & Obfuscation**: The admin UI must only display aggregate readiness status, usable entry counts, and configuration health (e.g., [Valid], [Missing Server Secret], [Malformed URL]), masking or excluding all raw credentials.

## 5. Exceptions & Boundary Cases

| Scenario | Condition | Handling |
| :--- | :--- | :--- |
| Backend Secret Missing | Supabase Edge Function runs without configured provider secret | Edge Function returns available static fallback/STUN entries; admin dashboard displays incomplete configuration status. |
| Token Generation Expiry | A long call persists past initial ephemeral token validity | Existing peer connection maintains active media channel; token refresh is triggered for subsequent ICE restarts or new peer connections. |
| Symmetric NAT Without Functional TURN | All TURN servers unreachable or unconfigured on restrictive mobile network | Connection handshake times out; display actionable diagnostic notification advising network relay restriction. |
| Malformed Legacy Admin Entry | Stored `turn_servers` or `ice_fallback_servers` contains invalid JSON or missing URLs | Filter out corrupt entries, log diagnostic warning, and continue using valid STUN/TURN configurations. |
| Non-Admin Access to Diagnostic Config | Unauthorized user attempts to access admin configuration endpoints | Enforce strict role-based access checks at backend edge layer; reject with 403 Forbidden. |
| Offline or Backend Unreachable | Client cannot reach Supabase Edge Function prior to call | Fall back to embedded default STUN servers to allow direct LAN/open NAT calls to proceed. |

## 6. Acceptance Criteria
1. The existing shared ICE resolver remains the sole authority powering 1-on-1 calls, group calls, and P2P file transfers without code duplication.
2. No permanent TURN secrets, master tokens, or private provider credentials exist in client-side bundles or frontend source files.
3. Dynamic or time-limited TURN credentials are securely generated and served via backend Edge Functions.
4. Configured TURN endpoints support UDP and TCP transports, with TLS/TURNS enabled where supported by the provider.
5. The Admin Panel indicates the number of usable TURN endpoints and highlights missing or incomplete server configurations without revealing raw secrets.
6. Active WebRTC connections provide access to connection statistics distinguishing relay candidates from direct (host/srflx) candidates.
7. The platform retains full backward compatibility with any entries defined in `turn_servers` and `ice_fallback_servers` in platform settings.
8. WebRTC engines consistently wait for ICE configuration resolution prior to initializing RTCPeerConnection instances.
9. STUN fallback, E2EE chat messaging, file transfer, Movements, and call control features continue to operate without regression.

## 7. Out of Scope (Current Release)
1. Automated simulated carrier-network emulation inside the local build environment (real-device validation handled as an operator procedure).
2. Dynamic in-call bitrate downscaling based on cellular carrier roaming quotas.
3. Custom TURN server deployment or maintenance tooling outside of standard integration.
4. In-call video background segmentation and real-time noise suppression neural models.