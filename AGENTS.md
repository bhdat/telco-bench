# AGENTS.md

## Phân công vai trò (Agent Roles)

- **Neon Medium (`Gemini Neon (Medium)`)**:
  - Tạo thiết kế (kiến trúc, đặc tả bộ đề, kế hoạch triển khai), lưu tài liệu trong thư mục `docs/` và cập nhật chỉ mục (`docs/INDEX.md`).
  - Viết và cập nhật tài liệu.
  - Rà soát, kiểm tra kết quả (code, build, test, đối chiếu thiết kế) đảm bảo tuân thủ đúng tài liệu thiết kế trong `docs/`, sau đó cập nhật lại trạng thái trong tài liệu và chỉ mục `docs/INDEX.md`.
- **Helium (`Gemini Helium`)**:
  - Thực hiện công việc lập trình (viết code, chỉnh sửa mã nguồn) và **tuân thủ nghiêm ngặt** các tài liệu thiết kế trong thư mục `docs/`.

## Tài liệu thiết kế (Design Docs)

- Mọi tài liệu thiết kế phải được tạo và lưu trữ trong thư mục `docs/`.
- **Đánh chỉ mục (`docs/INDEX.md`)**:
  - Mọi tài liệu trong `docs/` phải được đánh mã chỉ mục rõ ràng và liệt kê đầy đủ trong `docs/INDEX.md` (mã, tên tài liệu, liên kết, trạng thái, ngày cập nhật/rà soát).
  - **Cập nhật sau khi tạo/sửa**: Ngay khi tạo mới hoặc chỉnh sửa bất kỳ tài liệu nào trong `docs/`, phải cập nhật `docs/INDEX.md`.
  - **Cập nhật sau khi rà soát kiểm tra**: Sau mỗi lần rà soát/kiểm tra (code, build, test, đối chiếu thiết kế), phải cập nhật lại trạng thái/ghi chú kiểm tra trong tài liệu liên quan và trong `docs/INDEX.md`.
- Quá trình lập trình phải đọc và tuân thủ đúng thiết kế đã định nghĩa trong `docs/`. Nếu cần thay đổi thiết kế, phải cập nhật tài liệu trong `docs/` và `docs/INDEX.md` trước (do **Neon Medium** thực hiện).

## Quản lý gói (Package Manager)

- Luôn sử dụng **`pnpm`** để cài đặt phụ thuộc và chạy script (`pnpm install`, `pnpm add`, `pnpm test`, `pnpm build`, v.v.).
- Không sử dụng `npm`, `yarn` hoặc `bun` cho quy trình phát triển/CI.

## Quy tắc Git

- **Cho phép** tạo `git commit` với thông điệp rõ ràng cho các thay đổi đã hoàn thành và kiểm tra.
- **Không** tự ý chạy `git push` trừ khi người dùng yêu cầu trực tiếp.
