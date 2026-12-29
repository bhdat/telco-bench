# Chỉ mục Tài liệu Thiết kế (`docs/INDEX.md`)

Tất cả tài liệu thiết kế của dự án **telco-bench** (`github.com/bhdat/telco-bench`) được quản lý và đánh chỉ mục tại đây theo quy định trong [AGENTS.md](../AGENTS.md).

## Quy ước trạng thái

- `Draft`: Đang soạn thảo / chờ xác nhận.
- `Approved`: Đã thống nhất, sẵn sàng để **Helium** triển khai code.
- `In Progress`: Đang được triển khai.
- `Reviewed`: Đã rà soát kiểm tra (code, build, test, đối chiếu thiết kế).

## Danh sách tài liệu

| Mã | Tài liệu | Liên kết | Trạng thái | Cập nhật lần cuối | Rà soát lần cuối | Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `012` | `telco-bench`: Định vị Sản phẩm & Chiến lược Flagship OPC | [012-prd-and-positioning.md](./012-prd-and-positioning.md) | `Approved` | 2026-12-22 | — | Benchmark mở đánh giá LLM cho Viễn thông, Datacom & An ninh Hạ tầng |
| `013` | `telco-bench`: Cấu trúc Bộ Đề (5 Miền) & Cơ chế Chấm Điểm | [013-benchmark-taxonomy-and-scoring.md](./013-benchmark-taxonomy-and-scoring.md) | `Approved` | 2026-12-22 | — | 5 miền × 20%, chấm lai xác định + 4 lớp bảo vệ đo kiểm (`SAFETY_FAIL`, `Pass^3`, holdout, dual license) |
| `014` | `telco-bench`: Kiến trúc Kỹ thuật & Lộ trình MVP | [014-architecture-and-mvp-roadmap.md](./014-architecture-and-mvp-roadmap.md) | `Approved` | 2026-12-22 | — | TypeScript/pnpm, 3 HTTP adapters (Cloud + Ollama/vLLM), 50 bài `v0.1` & lộ trình 2 tuần |
| `015` | `telco-bench`: Đặc tả Kỹ thuật Chi tiết (Schema, Providers, Evaluators & CLI) | [015-technical-specification.md](./015-technical-specification.md) | `Reviewed` | 2026-12-22 | 2026-12-24 | Core engine `v0.1.0`, đủ 50/50 bài có `diagram` Mermaid, đã thêm GitHub Actions CI & đồng bộ `README.md` |
| `016` | Yêu cầu Hoàn thiện `v0.1.0` & Chuẩn bị Dữ liệu Bài Featured (`buihuudat.com`) | [requests/016-v0.1-release-and-featured-readiness.md](./requests/016-v0.1-release-and-featured-readiness.md) | `Reviewed` | 2026-12-29 | 2026-12-29 | Hoàn tất 5-model leaderboard (`results/v0.1-*`), `SAFETY_FAIL` audit, `CITATION.cff` (ORCID + MIT), `README.md` & sẵn sàng Release `v0.1.0` |
