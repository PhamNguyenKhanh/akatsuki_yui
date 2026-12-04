# SYSTEM INTEGRATION ANALYSIS — AKATSUKI YUI

> **Phase:** Phase 0 — Khảo sát hệ thống hiện tại  
> **Mục tiêu:** Đánh giá kiến trúc, authentication, notification model, Pusher realtime và API hiện tại của Akatsuki Yui để làm cơ sở thiết kế tích hợp cho Desktop Companion.  
> **Trạng thái:** Verified against repository source code

---

## 1. Cấu trúc Source Code Next.js

Akatsuki Yui được xây dựng theo kiến trúc **Modular Monolith** trên **Next.js 16 App Router** (`next@^16.4.6`), **React 19**, **TypeScript**, **PostgreSQL**, **Prisma ORM 6.19.3**.

### 1.1. Cấu trúc thư mục chính (`src/`)

- `src/app/` — App Router pages và API Route Handlers:
  - `(auth)/`: `/login`, `/register`, `/pending-approval`, `/forgot-password`, `/reset-password`
  - `(dashboard)/`: `/dashboard`, `/projects`, `/notifications`, `/documents`, `/reports`, `/activity`, `/profile`, `/admin/*`
  - `api/`: chứa cả legacy routes (`/api/notifications/*`, `/api/pusher/auth`) và versioned routes (`/api/v1/*`)
- `src/modules/` — Business logic tách theo domain:
  - `auth/`, `authorization/`, `notifications/`, `projects/`, `project-members/`, `tasks/`, `sprints/`, `documents/`, `schedule/`, `users/`, `reports/`, `activity/`
- `src/lib/` — Hạ tầng dùng chung:
  - `auth.ts`, `auth.config.ts` (Auth.js v5)
  - `prisma.ts`, `env.ts`, `errors.ts`, `api-response.ts`, `rate-limit.ts`
  - `pusher-channels.ts`, `pusher-server.ts`, `pusher-client.ts`
  - `safe-url.ts`, `zalo-summary.ts`, `timezone.ts`
- `src/components/` — UI components (`ui/` shadcn/ui và `features/` theo domain).
- `src/middleware.ts` — Edge middleware kiểm tra session cookie cho các `PROTECTED_ROUTE_PREFIXES` và gắn security headers / CSP nonce.

---

## 2. Cơ chế Đăng nhập và Xác thực Hiện tại

### 2.1. Tổng quan luồng Auth
- Sử dụng **Auth.js v5** (`next-auth@5.0.0-beta.32`) với `Credentials` provider và session strategy **`jwt`** (`maxAge: 7 days`).
- `POST /api/v1/auth/login` (`src/app/api/v1/auth/login/route.ts`) gọi `performCredentialsLogin()`:
  - Kiểm tra rate limit (`executeWithLoginRateLimit`).
  - Gọi `signIn("credentials", { email, password, redirect: false })`.
  - Auth.js tạo JWT và set **HttpOnly Cookie** (`authjs.session-token` / `__Secure-authjs.session-token`).
  - Response body chỉ trả về `{ data: { user: SafeUserDTO } }`, **không trả về access token / Bearer token**.
- `requireActiveUser()` (`src/modules/authorization/require-auth.ts`):
  - Chỉ đọc session từ `await auth()` (tức đọc cookie của Auth.js).
  - Sau đó gọi `loadTrustedAuthContext(session.user.id, { expectedTokenVersion })` để truy vấn PostgreSQL, kiểm tra `user.status === ACTIVE`, đối chiếu `tokenVersion`, và load `roles` + `permissions` mới nhất từ DB.
- `POST /api/v1/auth/logout` tăng `tokenVersion` trong DB (`revokeUserSessionOnLogout`) để vô hiệu hóa JWT cũ và gọi `signOut`.

### 2.2. Đánh giá: Auth flow hiện tại có hỗ trợ Desktop Client không?
**Kết luận: Chưa hỗ trợ trực tiếp.** Các rào cản cụ thể:
1. **Phụ thuộc hoàn toàn vào HttpOnly Cookie của Auth.js:** `requireActiveUser()` không đọc header `Authorization: Bearer <token>`.
2. **Không có endpoint cấp token cho client ngoài trình duyệt:** `/api/v1/auth/login` không trả token trong JSON response.
3. **Hạn chế của Tauri WebView:** Tauri chạy frontend ở origin cục bộ (`tauri://localhost` hoặc `http://tauri.localhost`), khác origin với web app production (`https://...`). Việc dùng cookie cross-origin dễ bị chặn bởi chính sách `SameSite` / `Secure` / CORS và không thể lưu an toàn hoặc sử dụng từ tầng Rust native.

---

## 3. Cấu trúc Bảng `Notification` trong Prisma

Định nghĩa tại `prisma/schema.prisma` (lines 429–537):

### 3.1. Model `Notification`
| Trường | Kiểu dữ liệu | Ghi chú |
|---|---|---|
| `id` | `String @id @default(uuid()) @db.Uuid` | Khóa chính ổn định, dùng để deduplicate |
| `userId` | `String @db.Uuid` | Người nhận thông báo |
| `actorId` | `String? @db.Uuid` | Người thực hiện hành động (nullable, vd: hệ thống/deadline) |
| `projectId` | `String? @db.Uuid` | Project liên quan (nullable) |
| `type` | `NotificationType` | Enum 13 loại |
| `title` | `String @db.VarChar(255)` | Tiêu đề ngắn |
| `message` | `String @db.Text` | Nội dung chi tiết |
| `targetUrl` | `String? @db.VarChar(500)` | Đường dẫn nội bộ (relative path) |
| `entityType` | `String @db.VarChar(50)` | `"Task"`, `"Project"`, `"User"`, `"TaskComment"` |
| `entityId` | `String @db.Uuid` | ID đối tượng liên quan |
| `metadata` | `Json?` | Metadata bổ sung (`taskCode`, `taskTitle`, `projectName`, v.v.) |
| `dedupKey` | `String? @db.VarChar(200)` | Khóa chống trùng (`@@unique([userId, dedupKey])`) |
| `isRead` | `Boolean @default(false)` | Trạng thái đã đọc |
| `readAt` | `DateTime?` | Thời điểm đọc |
| `createdAt` | `DateTime @default(now())` | Thời điểm tạo |

**Indexes hiện có:**
- `@@unique([userId, dedupKey])`
- `@@index([userId, isRead, createdAt(sort: Desc)])`
- `@@index([userId, createdAt(sort: Desc)])`
- `@@index([projectId])`
- `@@index([type, createdAt])`

### 3.2. Model `NotificationDelivery`
Theo dõi việc gửi thông báo qua kênh `EMAIL` (`PENDING`, `SENT`, `FAILED`, `UNKNOWN`), không tạo record cho `IN_APP`.

---

## 4. Các Loại Thông báo Đã Triển khai

Enum `NotificationType` gồm **13 giá trị**:

| Nhóm | `NotificationType` | Nơi phát sinh (`src/modules/`) | `targetUrl` |
|---|---|---|---|
| Tài khoản | `ACCOUNT_REGISTERED` | `auth/auth.service.ts` -> `notification-domain-events.ts` | `/admin/users` |
| Tài khoản | `ACCOUNT_APPROVED` | `users/user.service.ts` -> `notification-domain-events.ts` | `/dashboard` |
| Tài khoản | `ACCOUNT_REJECTED` | `users/user.service.ts` -> `notification-domain-events.ts` | `null` |
| Project | `PROJECT_MEMBER_ADDED` | `projects/project.service.ts`, `project-members/member.service.ts` | `/projects/${projectId}` |
| Project | `PROJECT_MEMBER_REMOVED` | `project-members/member.service.ts` | `/projects` |
| Project | `PROJECT_LEADER_CHANGED` | `project-members/member.service.ts` | `/projects/${projectId}` |
| Task | `TASK_ASSIGNED` | `tasks/task.service.ts`, `tasks/task-assignment.service.ts` | `/projects/${projectId}/tasks/${taskId}` |
| Task | `TASK_SUBMITTED_FOR_REVIEW` | `tasks/task-workflow.service.ts` | `/projects/${projectId}/tasks/${taskId}` |
| Task | `TASK_REVIEW_APPROVED` | `tasks/task-workflow.service.ts` | `/projects/${projectId}/tasks/${taskId}` |
| Task | `TASK_REVIEW_REJECTED` | `tasks/task-workflow.service.ts` | `/projects/${projectId}/tasks/${taskId}` |
| Comment | `TASK_COMMENT_MENTION` | `tasks/task-comment.service.ts` | `/projects/${projectId}/tasks/${taskId}` |
| Deadline | `TASK_DEADLINE_REMINDER` | `notifications/notification-deadline.service.ts` (qua cron `/api/internal/notifications/process`) | `/projects/${projectId}/tasks/${taskId}` |
| Hệ thống | `SYSTEM` | Chưa có emitter sử dụng | — |

---

## 5. Cơ chế Phát Sự kiện Pusher & Phân quyền Private Channel

### 5.1. Cấu hình Server & Client
- **Server (`src/lib/pusher-server.ts`):** Dùng SDK `pusher` (`useTLS: true`), đọc `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`. Hàm `triggerPusherEvent(channel, event, data)` tự catch lỗi và log warning (không làm fail transaction).
- **Client (`src/lib/pusher-client.ts`):** Dùng `pusher-js` (`forceTLS: true`), `channelAuthorization: { endpoint: "/api/pusher/auth", transport: "ajax" }`.
- **Channels (`src/lib/pusher-channels.ts`):**
  - `private-user-${userId}` — event: `notification:created`
  - `private-task-${taskId}` — events: `task-comment:created`, `task-comment:deleted`

### 5.2. Lỗ hổng Realtime Hiện tại (Phát hiện quan trọng)
- Hiện tại **CHỈ DUY NHẤT `TASK_COMMENT_MENTION`** trong `src/modules/tasks/task-comment.service.ts` (lines 239–251) gọi `triggerPusherEvent(getUserNotificationsChannel(handle.recipientUserId), PUSHER_EVENTS.NOTIFICATION_CREATED, ...)`.
- **11 loại thông báo còn lại** (giao task, gửi review, duyệt/từ chối review, thêm/xóa thành viên project, đổi leader, nhắc hạn deadline, đăng ký/duyệt tài khoản) **CHƯA gọi `triggerPusherEvent`**, nên `NotificationBell` trên web và Desktop Companion sẽ không nhận được realtime event cho các loại thông báo này nếu không bổ sung.
- Payload Pusher ở `task-comment.service.ts` hiện chỉ gửi `{ notificationId, title, message, targetUrl }`, chưa đồng bộ đầy đủ với `NotificationDTO` (thiếu `id`, `type`, `createdAt`, `projectId`, `project`, `actor`, `entityType`, `entityId`).

### 5.3. Endpoint Xác thực Private Channel
- Endpoint hiện có: `POST /api/pusher/auth` (`src/app/api/pusher/auth/route.ts`).
- Hỗ trợ `application/json` và `application/x-www-form-urlencoded` (`socket_id`, `channel_name`).
- Kiểm tra:
  - `requireActiveUser()` (yêu cầu session cookie Auth.js).
  - `private-user-${targetUserId}`: bắt buộc `targetUserId === actor.userId`.
  - `private-task-${taskId}`: kiểm tra UUID, quyền `TASK_READ` và `assertTaskReadAccess`.
- **Đánh giá:** Endpoint đã có sẵn logic phân quyền chuẩn xác, nhưng đang phụ thuộc Auth.js cookie nên Desktop Client chưa gọi trực tiếp được nếu chưa hỗ trợ Bearer Token.

---

## 6. Quy ước URL Trang Task, Project và Notification

Tất cả `targetUrl` lưu trong DB là relative path (được sanitize qua `sanitizeInternalTargetPath()` trong `src/lib/safe-url.ts`):
- **Notification Center:** `/notifications`
- **Project Detail:** `/projects/[projectId]`
- **Project List:** `/projects`
- **Task Detail:** `/projects/[projectId]/tasks/[taskId]`
- **Task List / Kanban:** `/projects/[projectId]/tasks`, `/projects/[projectId]/kanban`
- **Admin Users:** `/admin/users`
- **Dashboard:** `/dashboard`

---

## 7. API Thông báo Hiện tại & Khả năng Đồng bộ Offline

### 7.1. Các API hiện có
- `GET /api/v1/notifications` (và alias `/api/notifications`):
  - Query: `status` (`all | unread | read`), `type`, `projectId`, `page` (>=1), `pageSize` (1..100, default 10).
  - Sort: `createdAt DESC`.
  - Response: `{ data: { items: NotificationDTO[], totalItems, unreadCount, page, pageSize, totalPages } }`.
- `GET /api/v1/notifications/unread-count`: trả về `{ data: { unreadCount } }`.
- `PATCH /api/v1/notifications/[notificationId]/read`: body `{ isRead: boolean }`, trả về `NotificationDTO`.
- `POST /api/v1/notifications/mark-all-read`: trả về `{ data: { updatedCount } }`.

### 7.2. Đánh giá: Có đáp ứng đồng bộ offline không?
**Kết luận: Chưa đáp ứng đầy đủ và an toàn cho offline sync.** Lý do:
1. **Không có cursor / mốc thời gian (`since` / `afterCreatedAt` + `afterId`):** Dùng `page`/`pageSize` (offset pagination) sẽ bị trôi trang (trùng hoặc sót item) khi có thông báo mới được tạo trong lúc đang đồng bộ.
2. **Không lọc theo chiều tăng dần (`ASC`) khi replay:** Đồng bộ bù sau offline cần lấy các thông báo mới hơn `lastSyncedAt` theo thứ tự `createdAt ASC, id ASC` để cập nhật cursor chính xác.
3. **Chưa đồng bộ trạng thái đọc (`isRead`) từ Web về Desktop:** Nếu user đọc thông báo trên Web trong lúc Desktop offline, chỉ kéo thông báo mới tạo sẽ không cập nhật trạng thái `isRead` của các thông báo cũ trong SQLite cục bộ.
