# HANDOFF DOCUMENT — AKATSUKI YUI DESKTOP COMPANION

**Project:** Akatsuki Yui Desktop Companion  
**Project Type:** Windows Desktop Application  
**Framework:** Tauri 2  
**Frontend:** React + TypeScript + Vite  
**Native Backend:** Rust  
**Status:** Planning / Pre-Implementation  
**Purpose:** Realtime Notification Companion for Akatsuki Yui

---

# 1. PROJECT BACKGROUND

## 1.1. Existing System

Akatsuki Yui is an internal team and project management system.

Current technology stack:

- Next.js 16 App Router
- React 19
- TypeScript
- PostgreSQL
- Prisma ORM
- Modular Monolith Architecture
- Pusher Channels for realtime Task Discussion

The system provides project and task management capabilities for a small team.

Users may receive notifications about:

- New task assignments.
- Task updates.
- Changes to task status.
- Deadline changes.
- New task comments or discussion activity.
- Project-related updates.
- Other important system events.

## 1.2. Problem Statement

Users do not always keep the Akatsuki Yui website open and may not regularly check email.

Consequently, they may miss important task updates and notifications.

The goal is to create a lightweight Windows desktop companion that receives notifications in real time without requiring users to keep the website open.

## 1.3. Product Vision

Akatsuki Yui Desktop Companion is a lightweight Windows application that:

1. Runs in the Windows background.
2. Connects to Akatsuki Yui.
3. Receives notifications in real time.
4. Displays Windows desktop notifications.
5. Allows users to copy notification content quickly.
6. Opens the corresponding task or page in Akatsuki Yui.
7. Synchronizes notifications missed while offline.

The application is a companion to the existing web application, not a replacement for it.

---

# 2. IMPORTANT PRODUCT DECISIONS

The following decisions have already been made and must be respected.

## 2.1. No Automatic Zalo Sending

The application MUST NOT:

- Automatically control Zalo Desktop.
- Automatically send messages to Zalo groups.
- Simulate keyboard or mouse operations in Zalo.
- Take control of the user's desktop.
- Continuously monitor the screen.

Zalo automation is explicitly outside the current project scope.

The application may provide a convenient way to copy notification content so users can manually paste it into Zalo.

## 2.2. Background Operation

The application should primarily run in the Windows System Tray.

Expected behavior:

- Closing the main window should hide/minimize the application to the System Tray according to user settings.
- Users can reopen the application from the tray icon.
- Users can explicitly exit the application.
- The application should not interrupt normal desktop usage.
- The application should support optional startup with Windows.

## 2.3. Notification Experience

When a new notification arrives:

- Receive it in real time.
- Validate and deduplicate it.
- Store it locally.
- Display a Windows notification according to user preferences.

The notification should support:

- Notification title.
- Notification message.
- Event type.
- Creation time.
- Relevant project/task information.
- Action to open the corresponding page.
- Action to copy notification content where supported.

Do not require a custom popup with a five-second confirmation window. That was part of an earlier idea and is no longer the selected design.

## 2.4. Website Integration

The website may provide a Copy Notification Message button.

The desktop application should also support copying notification content from its own interface.

Both experiences should use a consistent notification message format.

---

# 3. TECHNOLOGY STACK

Preferred stack:

| Component | Technology |
|---|---|
| Desktop framework | Tauri 2 |
| Frontend | React |
| Language | TypeScript |
| Frontend build tool | Vite |
| Native backend | Rust |
| Realtime client | Pusher JavaScript SDK |
| Local database | SQLite |
| Database integration | Tauri SQL plugin or Rust database layer |
| Desktop notifications | Tauri Notification plugin |
| Clipboard | Tauri Clipboard Manager plugin |
| Open external URLs | Tauri Opener plugin |
| Startup with Windows | Tauri Autostart plugin |
| System Tray | Tauri native Tray API |
| Logging | Tauri Log plugin / Rust logging |
| Dependency management | npm/pnpm + Cargo |
| IDE | VS Code or Visual Studio Code with Rust tooling |
| Version control | Git |

Use Tauri 2 and compatible official plugin versions.

Do not mix Tauri 1 APIs or plugin packages into a Tauri 2 project.

The developer must verify current plugin compatibility before implementation.

## 3.1. Important Frontend Decision

Use React + TypeScript + Vite for the desktop frontend.

Do NOT use Next.js as the desktop frontend.

Reasons:

- The desktop application does not need Next.js SSR.
- The desktop frontend is bundled as static assets.
- The existing Next.js application remains the web application and backend.
- React components and TypeScript knowledge can be reused.
- The architecture stays simpler.

The desktop application communicates with the existing Next.js backend through HTTPS APIs and Pusher.

---

# 4. HIGH-LEVEL ARCHITECTURE

The application consists of two main parts.

## 4.1. Existing Web Application

Responsibilities:

- Authenticate users.
- Manage notification data.
- Store notifications in PostgreSQL.
- Publish realtime events through Pusher.
- Provide APIs for notification synchronization.
- Authorize users to access their own notifications.

PostgreSQL remains the source of truth.

## 4.2. Tauri Desktop Application

Responsibilities:

### React + TypeScript Frontend

- Login interface.
- Dashboard.
- Notification history.
- Notification details.
- Settings.
- Connection status.
- Copy notification content.
- User interactions.

### Rust Native Backend

- Application lifecycle.
- System Tray integration.
- Window management.
- Native commands.
- Local database access where appropriate.
- Secure credential integration.
- Native application configuration.
- Controlled access to operating-system capabilities.

### Tauri Plugins

Use official plugins where appropriate:

- Notification.
- Clipboard Manager.
- SQL.
- Autostart.
- Opener.
- Log.
- Store.
- Single Instance.
- Updater.

Do not install every plugin automatically. Only add what the application actually needs.

## 4.3. Realtime Integration

Pusher JavaScript SDK may run in the React frontend because Tauri uses a WebView for the frontend.

However, the developer must verify that the chosen Pusher client works correctly in the production Tauri Windows WebView.

If frontend lifecycle or background behavior becomes unreliable, evaluate moving the persistent realtime connection into a Rust-managed service or another native background component.

Do not assume a React component is always mounted when the application window is hidden.

The realtime connection must have an explicit lifecycle independent of ordinary page rendering.

## 4.4. Architecture Diagram

```text
+--------------------------------------+
|          Akatsuki Yui Web App        |
|                                      |
| Next.js + Prisma + PostgreSQL        |
+------------------+-------------------+
                   |
                   | Persist Notification
                   |
                   v
+--------------------------------------+
|         Notification Service        |
|                                      |
| Create Notification                  |
| Authorize User                       |
| Publish Realtime Event               |
+------------------+-------------------+
                   |
                   v
+--------------------------------------+
|           Pusher Channels            |
|                                      |
| Private User Notification Channel    |
+------------------+-------------------+
                   |
                   v
+--------------------------------------+
|       Tauri Desktop Application      |
|                                      |
| +----------------------------------+ |
| | React + TypeScript + Vite        | |
| |                                  | |
| | Dashboard                        | |
| | Notification History             | |
| | Settings                         | |
| | Pusher Client                    | |
| +----------------+-----------------+ |
|                  | Tauri IPC          |
| +----------------v-----------------+ |
| | Rust Native Backend              | |
| |                                  | |
| | System Tray                      | |
| | Application Lifecycle            | |
| | Native Commands                  | |
| | Local Data Access                | |
| | Secure Credential Integration    | |
| +----------------+-----------------+ |
|                  |                   |
| +----------------v-----------------+ |
| | SQLite                           | |
| | Local Notification Cache         | |
| | Sync Cursor                      | |
| | Local Settings                   | |
| +----------------------------------+ |
+--------------------------------------+
```

---

# 5. FUNCTIONAL REQUIREMENTS

## FR-01: Authentication

The desktop application must authenticate against the existing Akatsuki Yui backend.

Requirements:

- Reuse the existing authentication system where appropriate.
- Do not create a separate user/password database.
- Support logout.
- Handle expired sessions.
- Store authentication credentials using an appropriate secure Windows storage mechanism.
- Never embed server secrets in the desktop executable.
- Ensure one user cannot subscribe to another user's private notification channel.

The developer must inspect the existing authentication architecture before implementing this feature.

The authentication design should consider whether an existing login endpoint can safely support desktop clients or whether a dedicated device authorization flow is necessary.

Do not assume that an existing browser session can simply be reused inside Tauri.

## FR-02: Realtime Connection

The application must connect to Pusher Channels.

Requirements:

- Connect after successful authentication.
- Subscribe only to authorized private channels.
- Receive notification events.
- Handle connection errors.
- Reconnect after temporary network interruptions.
- Unsubscribe on logout.
- Avoid duplicate event handlers after reconnecting.
- Maintain the realtime connection when the main window is hidden.
- Clean up the connection when the application exits.

The Pusher App Secret must remain on the server.

## FR-03: Notification Processing

Every notification must be processed consistently.

Suggested fields:

- Notification ID.
- User ID.
- Event type.
- Title.
- Message.
- Created timestamp.
- Target URL.
- Read status.
- Additional metadata when necessary.

Requirements:

- Validate incoming payloads.
- Deduplicate using stable notification IDs.
- Do not trust client-provided user identity.
- Handle malformed or unsupported events safely.
- Avoid showing a toast before local persistence succeeds.

## FR-04: Windows Notifications

Display desktop notifications when new events arrive.

Requirements:

- Show title and message.
- Display application name and icon.
- Support opening the relevant website page.
- Respect notification preferences.
- Avoid repeatedly displaying the same notification.
- Handle Windows notification permission restrictions.
- Test behavior when the application window is hidden.
- Test behavior after the application is restarted.

## FR-05: Notification History

Provide an application interface containing:

- Notification list.
- Notification details.
- Read/unread state.
- Notification timestamps.
- Event categories.
- Search or filtering where useful.

Use pagination or incremental loading where necessary.

## FR-06: Copy Notification Content

Users can copy notification messages.

Suggested format:

[AKATSUKI YUI] TASK UPDATE

Task: Implement Notification Module
Project: Akatsuki Yui
Updated by: User Name
Status: In Progress

View details:
https://example.com/tasks/123

Requirements:

- Copy formatted text to the Windows Clipboard.
- Include a relevant URL when available.
- Do not include sensitive internal metadata.
- Provide clear copy-success feedback.
- Support copying from both the desktop app and the website.

## FR-07: Open Relevant Page

Users can open the relevant task or project in their default browser.

Requirements:

- Validate URLs.
- Only allow trusted Akatsuki Yui application domains.
- Avoid opening arbitrary URLs received from untrusted event payloads.
- Use the official Tauri Opener plugin or a controlled native implementation.

## FR-08: Offline Synchronization

When the desktop application is offline:

- It must not assume that all notifications have been received.
- It must recover missed notifications after reconnecting.
- It must synchronize using a reliable server-side API.
- It must use a cursor, timestamp, or another reliable pagination mechanism.
- It must deduplicate synchronized notifications against locally received events.

The synchronization process must handle pagination and avoid losing events during reconnection.

## FR-09: System Tray and Lifecycle

Requirements:

- Display a tray icon.
- Provide Open Application.
- Provide Settings.
- Provide Exit.
- Support minimizing/hiding the main window.
- Support optional startup with Windows.
- Ensure closing the window does not accidentally terminate the notification service.
- Ensure only one application instance runs when configured.
- Provide clear shutdown behavior.

The application must not rely on the main React window remaining mounted to preserve critical background behavior.

## FR-10: Settings

Initial settings:

- Start with Windows.
- Minimize to tray.
- Enable/disable desktop notifications.
- Notification sound preference, if supported.
- Notification categories.
- Account connection status.
- Application version.

Do not overcomplicate the first release.

---

# 6. SECURITY REQUIREMENTS

Security must be considered from the beginning.

- Never expose Pusher App Secret.
- Never embed backend credentials.
- Use private channel authorization.
- Enforce user-level authorization on the server.
- Use secure authentication and token storage.
- Validate notification payloads.
- Validate destination URLs.
- Avoid logging access tokens or personal secrets.
- Protect local SQLite data appropriately.
- Handle logout and token expiration correctly.
- Use HTTPS for communication with the production web application.
- Configure Tauri capabilities with least privilege.
- Only grant the frontend access to required plugins and commands.
- Avoid broad filesystem or shell permissions.
- Validate every IPC command input.
- Keep Rust commands narrowly scoped.

Installing a Tauri plugin does not mean the frontend should receive unrestricted access to it. Review the capability configuration and permissions for every plugin.

---

# 7. NON-FUNCTIONAL REQUIREMENTS

## Performance

- Lightweight background operation.
- Avoid unnecessary CPU and memory consumption.
- Do not continuously poll the server when realtime connection is available.
- Use pagination for notification history.
- Avoid loading all notifications into memory.
- Avoid unnecessary React rendering and repeated event subscriptions.

## Reliability

- Reconnect after network failures.
- Recover missed notifications.
- Deduplicate events.
- Preserve local notification state.
- Handle application restarts safely.
- Ensure the realtime service is not accidentally destroyed when the main window is hidden.

## Maintainability

- Separate React UI, application logic, and native Rust functionality.
- Use clear interfaces between frontend and native backend.
- Keep Rust commands small and focused.
- Avoid placing business logic in React components.
- Avoid unnecessary abstractions.
- Use TypeScript types for frontend contracts.
- Use Rust types for native command contracts.
- Validate data at trust boundaries.

## Usability

- Simple, clean Windows UI.
- No unnecessary animations.
- Clear connection status.
- Easy notification copying.
- Minimal interruption while working.

---

# 8. SUGGESTED PROJECT STRUCTURE

The final structure must be determined after evaluating the actual implementation requirements.

Suggested starting structure:

```text
akatsuki-yui-desktop/
|
+-- src/
|   |
|   +-- app/
|   |   +-- App.tsx
|   |   +-- routes/
|   |
|   +-- components/
|   |   +-- layout/
|   |   +-- notifications/
|   |   +-- common/
|   |
|   +-- features/
|   |   +-- auth/
|   |   +-- dashboard/
|   |   +-- notifications/
|   |   +-- settings/
|   |
|   +-- services/
|   |   +-- api/
|   |   +-- realtime/
|   |   +-- notification-formatter/
|   |
|   +-- hooks/
|   +-- types/
|   +-- utils/
|   +-- styles/
|
+-- src-tauri/
|   |
|   +-- src/
|   |   +-- commands/
|   |   +-- services/
|   |   +-- database/
|   |   +-- tray/
|   |   +-- lib.rs
|   |   +-- main.rs
|   |
|   +-- capabilities/
|   +-- icons/
|   +-- Cargo.toml
|   +-- tauri.conf.json
|
+-- tests/
|
+-- README.md
+-- package.json
+-- vite.config.ts
+-- tsconfig.json
```

Do not create unnecessary modules or layers.

Keep the project suitable for a small desktop application.

---

# 9. DEVELOPMENT CONSTRAINTS

Before implementation:

1. Inspect the existing Akatsuki Yui repository.
2. Understand the current authentication implementation.
3. Inspect the current notification model and event publishing mechanism.
4. Inspect Pusher configuration and authorization.
5. Identify existing API conventions.
6. Identify how task URLs are structured.
7. Propose the integration contract between the web app and desktop app.
8. Verify Tauri 2 plugin compatibility.
9. Verify notification behavior on Windows.
10. Verify how the realtime connection will remain active when the main window is hidden.

Do not assume that every required backend API already exists.

Do not modify unrelated parts of Akatsuki Yui.

Do not introduce breaking changes without documenting them.

Do not invent existing features or claim that integrations are complete without verification.

---

# 10. INITIAL ACCEPTANCE CRITERIA

The first usable release should satisfy:

- The application launches on Windows.
- It can authenticate an Akatsuki Yui user.
- It can connect to Pusher.
- It receives authorized notification events.
- It displays Windows desktop notifications.
- It stores received notifications locally.
- It prevents duplicate notifications.
- It can copy notification content.
- It can open the corresponding task page.
- It can synchronize missed notifications after reconnecting.
- It can run in the System Tray.
- It can be packaged for installation on another Windows machine.

---

# 11. OUT OF SCOPE

The following are explicitly excluded from the initial project:

- Automatic Zalo message sending.
- Zalo UI automation.
- Screen monitoring.
- Keyboard/mouse automation.
- Remote desktop control.
- General-purpose computer automation.
- Replacing the Akatsuki Yui website.
- Replacing email notifications.
- Building a separate backend solely for the desktop application unless technically justified.

---

# 12. EXPECTED CODING AGENT BEHAVIOR

The Coding Agent must work incrementally.

For each phase:

1. Inspect relevant code and documentation.
2. Explain the implementation approach.
3. Identify required backend changes.
4. Implement only the agreed scope.
5. Run relevant builds and tests.
6. Report completed work.
7. Report known limitations.
8. Identify the next phase.

Do not implement the entire application in one uncontrolled operation.

Do not make major technology or architecture changes without explaining why.

The priority is a functional, reliable, maintainable Windows desktop companion that integrates correctly with Akatsuki Yui.

The first task is Phase 0: inspect the existing system and produce an integration plan. Do not start implementing the entire desktop application immediately.