<p align="center">
  <img src="web-app/public/images/bobigo-logo.png" alt="Bobigo" width="128" height="128">
</p>

# Bobigo Studio

Ứng dụng AI chạy ngay trên máy của bạn: tải model, chat, đọc tài liệu và giao việc cho agent mà không cần gửi dữ liệu lên cloud.

*A local-first desktop AI app: run models, chat, read documents and hand tasks to an agent on your own computer.*

Bobigo Studio được xây dựng trên [Jane](https://github.com/4l0ne4ever/jane), một bản fork của [Jan](https://github.com/janhq/jan). Xem [NOTICE.md](NOTICE.md).

## Tính năng

- **Đồng nghiệp AI:** 12 trợ lý theo phòng ban, mỗi người có nhân vật, giọng nói chuyện và câu hỏi gợi ý riêng.
- **Đội nhóm:** giao một việc cho cả đội; trưởng nhóm phân công, từng người làm phần mình rồi trưởng nhóm tổng hợp, tất cả chạy trên máy.
- **Dự án gắn thư mục:** AI đọc, sửa file và chạy lệnh trong thư mục trên máy của bạn, và hỏi trước mỗi lần sửa hoặc chạy lệnh.
- **Chạy model trên máy** bằng llama.cpp và MLX (Apple Silicon), hoặc qua Ollama, LM Studio, Splash.
- **Ước tính trước khi tải:** tốc độ, RAM/VRAM và dung lượng đĩa theo đúng phần cứng của bạn.
- **Kết nối server có sẵn:** mọi API kiểu OpenAI, các nhà cung cấp cloud và MCP server.
- **Local-first:** dữ liệu nằm trong thư mục `Bobigo Studio` trên máy, khóa API nằm trong keychain của hệ điều hành.
- **Tiếng Việt mặc định**, kèm tiếng Anh và 15 ngôn ngữ khác.

## Thiết kế

Theo phong cách Modern của Bobigo AI Studio: nền trung tính, viền mảnh, phông hệ thống; màu chủ đề chỉ dùng để nhấn (tin nhắn của bạn, nút chính, mục đang chọn). Có 5 bảng màu, mỗi bảng có chế độ sáng và tối: Bobigo, Indigo, Evergreen, Amethyst, Porcelain.

| Muốn đổi | Sửa ở |
|---|---|
| Màu | `web-app/src/index.css` (token theo `data-palette`) |
| Robot Bobigo | `web-app/src/components/BobigoMascot.tsx`, `web-app/src/lib/mascot.ts` |
| Tên app và các link | `web-app/src/constants/brand.ts`, `src-tauri/tauri.conf.json` |
| Câu chữ của Bobigo | `web-app/src/locales/{vn,en}/bobigo.json` |

Tên nội bộ trong code (`jane_*`, `@janhq/*`, namespace `jane:`, binary `Jan-Desktop`) được giữ nguyên để dễ lấy bản mới từ upstream.

## Build

Cần Node.js ≥ 20, Yarn ≥ 4.5.3 (`corepack enable`), Rust, CMake và Command Line Tools của Xcode.

```bash
make dev                          # chạy bản phát triển
bash scripts/package-mac-local.sh # đóng gói .dmg cho Apple Silicon, không cần Xcode đầy đủ
yarn test                         # test
```

Bản đóng gói này ký ad-hoc, nên lần đầu mở trên máy khác cần vào **System Settings → Privacy & Security → Open Anyway**. App chưa có kênh tự cập nhật.

## Lấy bản mới từ Jane

```bash
git remote add upstream https://github.com/4l0ne4ever/jane.git
git fetch upstream && git merge upstream/main
```

## Giấy phép

Apache 2.0, xem [LICENSE](LICENSE). Logo và nhân vật robot Bobigo là nhận diện thương hiệu của Bobigo.
