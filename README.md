# Zalo OA AI Chatbot (Express + TypeScript + Google Gemini)

Bot Zalo Official Account (OA) sử dụng API chính thức của Zalo v3.0 kết hợp Google Gemini (`gemini-2.5-flash`) để trả lời tin nhắn thông minh, có lưu ngữ cảnh hội thoại theo từng người dùng và tự động gia hạn Zalo OA Access Token.

## Tính năng chính

- **Nhận tin nhắn qua Zalo Webhook** (`/webhook`) kèm xác thực chữ ký `X-ZEvent-Signature` (SHA-256).
- **Trả lời AI bằng Google Gemini** (`@google/genai`), hỗ trợ tùy chỉnh `SYSTEM_PROMPT`, lưu ngữ cảnh 10 lượt hội thoại gần nhất và lệnh `/reset` để xóa lịch sử chat.
- **Tự động gia hạn Access Token** (OAuth v4 Refresh Token) khi token hết hạn (mã lỗi `-216`) và lưu cục bộ vào `.zalo-tokens.json`.
- **Tự động chia nhỏ tin nhắn** nếu câu trả lời dài quá 2000 ký tự (giới hạn của Zalo OA CS API).
- **Chống xử lý trùng lặp** (`msg_id`) khi Zalo gửi lại webhook, và gửi lời chào tự động khi người dùng bấm **Quan tâm (follow)** OA.

---

## Hướng dẫn thiết lập từng bước

### Bước 1: Tạo Zalo Official Account (OA) & Zalo App

1. Truy cập [oa.zalo.me](https://oa.zalo.me) và tạo một **Zalo Official Account** (nếu chưa có).
2. Truy cập [developers.zalo.me](https://developers.zalo.me) -> **Thêm ứng dụng mới**.
3. Trong trang quản lý ứng dụng:
   - Vào **Cài đặt** để lấy **ID ứng dụng** (`ZALO_APP_ID`) và **Khóa bí mật của ứng dụng** (`ZALO_APP_SECRET`).
   - Vào **Official Account -> Quản lý Official Account** và liên kết ứng dụng với Zalo OA của bạn.
   - Cấp quyền gửi/nhận tin nhắn cho OA (ví dụ: `Quyền gửi tin nhắn qua OA`, `Quyền truy cập thông tin OA`).

### Bước 2: Lấy Access Token & Refresh Token cho OA

1. Truy cập [Zalo API Explorer](https://developers.zalo.me/tools/explorer) hoặc thực hiện luồng OAuth v4 cho OA.
2. Chọn ứng dụng của bạn -> chọn loại token là **OA Access Token** -> bấm **Lấy Access Token** và cấp quyền cho OA.
3. Sao chép cả **Access Token** và **Refresh Token** vào file `.env`.

### Bước 3: Lấy Google Gemini API Key

1. Truy cập [Google AI Studio](https://aistudio.google.com/apikey).
2. Tạo một API Key miễn phí và điền vào `GEMINI_API_KEY`.

### Bước 4: Cấu hình `.env` và chạy Bot

```bash
cd d:\zalo-oa-bot
copy .env.example .env
# Mở file .env và điền các key vừa lấy
npm install
npm run dev
```

Bot sẽ chạy tại `http://localhost:3000`.

### Bước 5: Public Webhook bằng ngrok (hoặc Cloudflare Tunnel)

Zalo yêu cầu Webhook URL phải dùng **HTTPS** công khai. Khi chạy ở máy cá nhân, bạn có thể dùng `ngrok`:

```bash
ngrok http 3000
```

Sao chép URL dạng `https://xxxx.ngrok-free.app` -> Webhook URL của bạn sẽ là:

```text
https://xxxx.ngrok-free.app/webhook
```

### Bước 6: Đăng ký Webhook trên Zalo Developers

1. Vào [developers.zalo.me](https://developers.zalo.me) -> Ứng dụng của bạn -> mục **Webhook**.
2. Dán **Webhook URL** (`https://xxxx.ngrok-free.app/webhook`) và bấm **Cập nhật**.
3. Sao chép **OA Secret Key** tại mục Webhook dán vào `ZALO_OA_SECRET_KEY` trong file `.env` (rồi khởi động lại bot).
4. Bật ít nhất 2 sự kiện sau:
   - `user_send_text` (Người dùng gửi tin nhắn văn bản)
   - `follow` (Người dùng quan tâm OA)

Bây giờ hãy mở Zalo, tìm OA của bạn và nhắn tin để thử nghiệm!

---

## Scripts

- `npm run dev` — Chạy chế độ phát triển (tự reload khi sửa code).
- `npm run typecheck` — Kiểm tra kiểu TypeScript.
- `npm run build` — Biên dịch TypeScript ra thư mục `dist/`.
- `npm start` — Chạy bản production từ `dist/server.js`.
