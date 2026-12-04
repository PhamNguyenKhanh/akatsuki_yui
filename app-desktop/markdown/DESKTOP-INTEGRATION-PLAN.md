# DESKTOP INTEGRATION PLAN — AKATSUKI YUI DESKTOP COMPANION

> **Phase:** Phase 0 — Kế hoạch tích hợp Web App ↔ Tauri 2 Desktop Companion  
> **Cơ sở:** Dựa trên [handoff-document.md](file:///d:/Akatsuki%20Yui/app-desktop/markdown/handoff-document.md) và [SYSTEM-INTEGRATION-ANALYSIS.md](file:///d:/Akatsuki%20Yui/app-desktop/markdown/SYSTEM-INTEGRATION-ANALYSIS.md)

---

## 1. Kiến trúc Tích hợp Tổng thể

Web App (`Next.js 16 + Prisma + PostgreSQL`) giữ vai trò **Single Source of Truth**, xác thực, phân quyền và phát sự kiện Pusher.  
Desktop App (`Tauri 2 + React/Vite + Rust + SQLite`) giao tiếp với Web App qua **HTTPS REST API (`/api/v1/*`)** sử dụng **Bearer Token** và kết nối **Pusher Channels** qua `private-user-${userId}`.

---

## 2. Phương án Xác thực cho Desktop Client (Auth Integration)

Vì Auth.js v5 cookie không phù hợp cho Tauri (`tauri://localhost` cross-origin & lưu trữ native), đề xuất bổ sung cơ chế **Desktop Session Token (Opaque Token hoặc Signed JWT dành riêng cho Desktop)** song song với Auth.js cookie mà **không phá vỡ** luồng Web hiện có:

1. **Model `DesktopSession` (hoặc `UserApiToken` trong Prisma):**
   - Lưu `id`, `userId`, `tokenHash` (SHA-256 của opaque token), `deviceName`, `lastUsedAt`, `expiresAt` (vd: 30 ngày), `revokedAt`, `createdAt`.
   - Khi user đổi mật khẩu hoặc bị Admin `SUSPEND` / `REJECT` / `revokeSession` (`tokenVersion` thay đổi), kiểm tra `user.status === ACTIVE` và thu hồi token tương ứng.
2. **Nâng cấp `requireActiveUser(request?: Request)`:**
   - Giữ nguyên bước đọc Auth.js cookie (`await auth()`) cho Web.
   - Nếu không có cookie (hoặc ưu tiên khi có header `Authorization: Bearer <token>`), kiểm tra `DesktopSession` trong PostgreSQL -> gọi `loadTrustedAuthContext(userId)` để lấy đầy đủ `roles` và `permissions` mới nhất.
   - Nhờ vậy, toàn bộ API `/api/v1/notifications/*`, `/api/pusher/auth` tự động dùng chung một tầng phân quyền duy nhất.
3. **Lưu trữ ở Desktop:**
   - Token trả về cho Desktop được lưu qua Rust (Windows Credential Manager / Tauri Store mã hóa) — **không** lưu plain-text trong `localStorage`.

---

## 3. Danh sách API Cần Bổ sung / Mở rộng

| STT | Method & Endpoint | Mục đích | Ghi chú |
|---|---|---|---|
| 1 | `POST /api/v1/desktop/auth/login` | Đăng nhập bằng email + password từ Desktop | Tái sử dụng `authenticateCredentials` + `executeWithLoginRateLimit`; trả `{ token, expiresAt, user, pusher: { key, cluster } }` |
| 2 | `POST /api/v1/desktop/auth/logout` | Thu hồi `DesktopSession` hiện tại | Đánh dấu `revokedAt = now()` theo Bearer token |
| 3 | `GET /api/v1/desktop/auth/me` | Kiểm tra phiên còn hiệu lực & lấy thông tin user/permissions | Dùng khi khởi động app để xác thực token |
| 4 | `GET /api/v1/notifications/sync` | Đồng bộ thông báo bị lỡ khi offline | Query: `afterCreatedAt`, `afterId`, `limit` (max 100), `includeUnreadIds` (optional). Trả về danh sách theo `createdAt ASC, id ASC`, `nextCursor`, `hasMore`, `unreadIds`, `unreadCount` |
| 5 | `POST /api/pusher/auth` *(mở rộng)* | Xác thực Pusher private channel cho cả Web & Desktop | Chấp nhận `Authorization: Bearer <token>` ngoài Auth.js cookie; kiểm tra `private-user-${actor.userId}` |

> **Lưu ý về CORS:** Các API `/api/v1/desktop/*`, `/api/v1/notifications/*`, `/api/pusher/auth` cần cấu hình CORS cho phép origin của Tauri (`http://tauri.localhost`, `tauri://localhost`, `http://localhost:1420` khi dev) kèm header `Authorization` và `Content-Type`.

---

## 4. Danh sách Thay đổi Backend Cần Thiết

1. **Phát Pusher realtime cho TẤT CẢ loại thông báo (khắc phục lỗ hổng hiện tại):**
   - Tạo helper tập trung `publishNotificationsRealtime(handles)` (hoặc tích hợp sau transaction tại các service gọi `recordTaskEventNotifications`, `recordProjectMemberAddedNotification`, `recordProjectMemberRemovedNotification`, `recordProjectLeaderChangedNotifications`, `recordAccountRegisteredNotifications`, `recordAccountStatusDecisionNotifications`, `runDeadlineReminderBatch`).
   - Đảm bảo chỉ gọi `triggerPusherEvent` **sau khi DB transaction commit thành công**.
2. **Chuẩn hóa Payload Pusher (`PUSHER_EVENTS.NOTIFICATION_CREATED`):**
   - Gửi đầy đủ `NotificationDTO` (hoặc tối thiểu: `id`, `userId`, `type`, `title`, `message`, `targetUrl`, `entityType`, `entityId`, `projectId`, `project`, `actor`, `metadata`, `isRead`, `createdAt`) để Desktop và Web `NotificationBell` hiển thị & copy ngay mà không cần gọi lại API.
   - Giữ tương thích ngược nếu `NotificationBell` đọc `title`, `message`, `targetUrl`.
3. **Database Schema (`prisma/schema.prisma`):**
   - Thêm model `DesktopSession` (hoặc `UserDeviceToken`) có index `(userId, revokedAt)` và unique `(tokenHash)`.
   - Giữ nguyên bảng `Notification` (index `[userId, createdAt(sort: Desc)]` đã có; cân nhắc thêm `[userId, createdAt, id]` nếu cần tối ưu keyset cursor).
4. **Auth Helper (`src/modules/authorization/require-auth.ts`):**
   - Hỗ trợ đọc Bearer token từ `headers()` (Next.js `next/headers`) hoặc `request.headers` khi không có Auth.js cookie, sau đó chạy cùng `loadTrustedAuthContext`.
5. **Đồng bộ format Copy Notification:**
   - Tham khảo `src/lib/zalo-summary.ts` trên Web để giữ format copy nhất quán giữa Web và Desktop (khớp FR-06 trong handoff).

---

## 5. Đề xuất Quản lý Realtime Lifecycle (Tauri 2)

### 5.1. Vấn đề cốt lõi
- `pusher-js` chạy tốt trong Tauri 2 WebView2 (`forceTLS: true`), nhưng:
  1. Nếu người dùng bấm nút đóng `[X]`, mặc định cửa sổ sẽ bị destroy -> mất kết nối WebSocket.
  2. Khi ẩn cửa sổ xuống System Tray lâu, Windows / WebView2 có thể throttle timer hoặc tạm ngưng kết nối khi máy sleep/mất mạng.

### 5.2. Kiến trúc Lifecycle Đề xuất (Theo 2 tầng)
- **Tầng 1 — Tauri Window & Tray Lifecycle (Rust):**
  - Dùng `tauri-plugin-single-instance` đảm bảo chỉ có 1 instance chạy.
  - Chặn sự kiện `CloseRequested` trên main window: nếu bật setting *Minimize to tray*, gọi `event.prevent_close()` và `window.hide()` (tuyệt đối **không** destroy WebView).
  - System Tray menu: `Open Application`, `Settings`, `Exit` (chỉ `Exit` mới gọi `app.exit(0)` và dọn dẹp).
- **Tầng 2 — Realtime Manager & Reconnect-Sync (Frontend Singleton):**
  - Khởi tạo `RealtimeService` ở root app (`App.tsx`), **tách rời khỏi lifecycle của từng page/route** để không bao giờ bị unmount/duplicate listener.
  - Cấu hình `PusherClient` với custom `authorizer` gửi `Authorization: Bearer <token>` tới `POST /api/pusher/auth`.
  - **Cơ chế chống sót sự kiện (Mandatory):**
    - Mọi sự kiện `notification:created` nhận được đều qua bước **validate (Zod) -> deduplicate theo `notification.id` -> lưu SQLite -> rồi mới bắn Windows Toast Notification**.
    - Lắng nghe `pusher.connection.bind("state_change")`: mỗi khi chuyển từ `connecting` / `unavailable` / `disconnected` sang `connected` (bao gồm lúc mở app, lúc mạng hồi phục, hoặc lúc máy wake from sleep), tự động gọi `GET /api/v1/notifications/sync?afterCreatedAt=...&afterId=...` để kéo toàn bộ thông báo bị lỡ vào SQLite trước khi cập nhật UI.
  - **Phương án dự phòng (nếu thực tế WebView2 bị Windows throttle quá mạnh khi hide lâu):**
    - Chuyển kết nối WebSocket Pusher sang một **Rust background task** (`tokio-tungstenite` + `tauri-plugin-notification` từ Rust) để chạy hoàn toàn độc lập với WebView.

---

## 6. Các Rủi ro và Điểm Chưa Xác định

| Rủi ro / Điểm chưa xác định | Mức độ | Hướng xử lý đề xuất |
|---|---|---|
| **Windows WebView2 Background Throttling:** Khi ẩn cửa sổ dài ngày, Chromium WebView2 có thể đưa tiến trình vào Efficiency Mode làm chậm hoặc ngắt WebSocket. | Trung bình–Cao | Kiểm thử thực tế trên Windows ở Phase 1–2; nếu bị ngắt thường xuyên, bổ sung fallback polling nhẹ (chỉ khi WS disconnected) hoặc chuyển WS client sang Rust. |
| **Giới hạn kết nối đồng thời của Pusher Free Plan:** Gói Sandbox miễn phí giới hạn 100 concurrent connections (đủ cho nhóm sinh viên nhỏ, nhưng mỗi user mở cả Web + Desktop sẽ tốn 2 connections). | Thấp–Trung bình | Theo dõi số connection trên Pusher Dashboard; đảm bảo `unsubscribe` và `disconnect()` đúng khi logout/exit. |
| **CORS & `NEXT_PUBLIC_APP_URL`:** Nếu deploy Vercel/domain thật, Desktop cần biết Base URL cố định và Web phải trả CORS headers hợp lệ cho Tauri origin. | Trung bình | Cấu hình Base URL rõ ràng trong Desktop (`VITE_API_BASE_URL` / Settings) và whitelist origin Tauri ở backend. |
| **Đồng bộ trạng thái đã đọc (`isRead`) 2 chiều:** Khi user đọc thông báo trên Web lúc Desktop offline, Desktop cần cập nhật lại badge unread. | Thấp | Bổ sung `unreadIds` hoặc `updatedAfter` trong endpoint `/api/v1/notifications/sync`. |
| **Windows Notification Permission & Click Action:** Tauri Notification plugin trên Windows có thể bị Focus Assist chặn hoặc hành vi click vào toast để mở thẳng `targetUrl` cần kiểm chứng trên Windows 10/11. | Trung bình | Xác minh `tauri-plugin-notification` v2 trên Windows thực tế trước khi chốt UX click-to-open. |
