# 014 — `telco-bench`: Kiến trúc Kỹ thuật & Lộ trình MVP (2 tuần)

- **Mã tài liệu**: `014`
- **Nhánh tài liệu**: `docs/projects/telco-bench/`
- **Trạng thái**: `Approved`
- **Người tạo**: Neon Medium
- **Ngày tạo**: 2026-12-22
- **Rà soát lần cuối**: —

---

## 1. Lựa chọn Công nghệ (Tech Stack)

Giữ kiến trúc **siêu nhẹ, thuần chuẩn, dễ mở rộng cho OPC**:
- **Runtime**: Node.js `>= 22` & Bun (thuần Web API / ESM, dùng `fetch` native, không cài SDK nặng của từng hãng nếu không cần).
- **Ngôn ngữ**: **TypeScript** (strict mode).
- **Package Manager**: **`pnpm`** (hỗ trợ chạy nhanh cho người dùng qua `pnpm dlx telco-bench` và `bunx telco-bench`).
- **Phụ thuộc tối thiểu**:
  - `yaml` (parse bộ đề `.yaml` trong `datasets/`).
  - `zod` (kiểm tra chặt cấu trúc mỗi bài toán và file kết quả).
  - `tsup` & `vitest` (build CLI 1 file + test).
- **Provider Adapters (Thuần HTTP `fetch`)**:
  - `openai-compatible` (chạy được ngay với **OpenAI, OpenRouter, DeepSeek, Qwen, vLLM, Ollama local** chỉ bằng đổi `baseUrl` + `apiKey`).
  - `anthropic` (Claude Messages API).
  - `google` (Gemini GenerateContent API).

---

## 2. Cấu trúc Thư mục Repo (`github.com/bhdat/telco-bench`)

```text
telco-bench/
├── datasets/
│   └── v0.1/
│       ├── d1-ip-mpls-srv6/        # 10 bài toán IP/MPLS & SRv6
│       ├── d2-datacom-fixed/       # 10 bài toán Datacom & Fixed/Access
│       ├── d3-5g-core-standards/   # 10 bài toán 3G/4G/5G Core & 3GPP/RFC
│       ├── d4-infra-security/      # 10 bài toán An ninh Hạ tầng Viễn thông
│       └── d5-netops-yang/         # 10 bài toán NetOps, YANG & RCA
├── results/                        # Kết quả JSON & Leaderboard Markdown công khai
│   └── v0.1-leaderboard.md
├── src/
│   ├── cli.ts                      # Entrypoint CLI (validate, run, report)
│   ├── schema.ts                   # Zod schema cho Task & Result
│   ├── providers/
│   │   ├── openai.ts               # OpenAI / OpenRouter / DeepSeek / Ollama / vLLM
│   │   ├── anthropic.ts            # Claude
│   │   └── gemini.ts               # Gemini
│   ├── evaluators/
│   │   ├── deterministic.ts        # Chấm chính xác / regex / cấu trúc
│   │   ├── configCheck.ts          # Kiểm tra must-have / must-not-have + Safety Flag
│   │   └── rubric.ts               # Chấm checklist rubric có cấu trúc
│   ├── runner.ts                   # Chạy song song có giới hạn concurrency + retry + đo latency/cost
│   └── reporters/
│       ├── terminal.ts             # Bảng điểm Minimalist trên CLI
│       ├── json.ts                 # Xuất file JSON chi tiết từng câu trả lời
│       └── leaderboard.ts          # Sinh bảng xếp hạng Markdown sẵn sàng đăng blog & README
├── tests/
├── package.json
├── tsconfig.json
└── README.md
```

---

## 3. Giao diện Dòng lệnh (CLI UX)

```bash
# 1. Kiểm tra tính hợp lệ của toàn bộ bộ đề YAML
pnpm dlx telco-bench validate

# 2. Chạy benchmark cho 1 model (OpenRouter / OpenAI / Anthropic / Gemini / Ollama local)
pnpm dlx telco-bench run --provider openai --model gpt-5 --out results/gpt-5.json
pnpm dlx telco-bench run --provider openai --base-url http://localhost:11434/v1 --model qwen3:32b --out results/qwen3.json

# 3. Sinh bảng xếp hạng Markdown từ thư mục results/ để dán thẳng vào README & buihuudat.com/articles
pnpm dlx telco-bench report results/ --format markdown > results/v0.1-leaderboard.md
```

---

## 4. Lộ trình Triển khai MVP (2 tuần cho 1 người / OPC)

### Tuần 1 — Runner, Evaluators & 25 Bài toán Đầu tiên
- **Ngày 1–2**: Khởi tạo repo `github.com/bhdat/telco-bench` (`pnpm`, TypeScript, `zod`, `vitest`), xây `schema.ts`, lệnh `validate` và 3 HTTP adapters (`openai-compatible`, `anthropic`, `gemini`).
- **Ngày 3–4**: Xây `runner.ts` (chạy song song có rate-limit, retry, đo latency & token) và 3 bộ chấm điểm (`deterministic`, `configCheck`, `rubric`) kèm unit test.
- **Ngày 5–7**: Soạn **25 bài toán hạt giống** (5 bài / miền) từ kinh nghiệm thực tế Viettel & Huawei — chạy thử nghiệm đầu tiên trên 3 model để tinh chỉnh độ khó và bộ assertion.

### Tuần 2 — Hoàn thiện 50 Bài toán `v0.1`, Chạy Leaderboard & Bài Flagship
- **Ngày 8–10**: Mở rộng đủ **50 bài toán chuẩn `v0.1`** (10 bài / miền), kiểm duyệt kỹ từng bài đảm bảo không mơ hồ và không có lỗi chuẩn RFC/3GPP.
- **Ngày 11–12**: Chạy benchmark chính thức trên **6–8 model hàng đầu** (Frontier API + Open-Weights như DeepSeek/Qwen), sinh `results/v0.1-leaderboard.md`, hoàn thiện `README.md` (MIT License) và phát hành **`v0.1.0`** trên GitHub & npm.
- **Ngày 13–14**: Xuất bản bài viết Flagship song ngữ EN/VI trên **`buihuudat.com/articles`** phân tích số liệu thật và các lỗi ảo giác nguy hiểm nhất của LLM trong mạng viễn thông, Pin `telco-bench` lên đầu trang `github.com/bhdat`.

---

## 5. Tiêu chí Nghiệm thu `v0.1.0` (Neon Medium)
- [x] Repo độc lập `github.com/bhdat/telco-bench` (Dual License: MIT + CC BY-NC-SA 4.0), `telco-bench validate` pass 100% cho đủ 50 bài toán 5 miền.
- [x] Hỗ trợ chạy cả Cloud API lẫn Local LLM (`Ollama` / `vLLM` qua `--base-url`).
- [ ] Có bảng xếp hạng thật của ít nhất 5 model trong `results/v0.1-leaderboard.md` (ghi rõ điểm từng miền, số lỗi `SAFETY_FAIL`, độ trễ và chi phí).
- [ ] Đã đăng bài phân tích benchmark `v0.1` lên `buihuudat.com/articles` và Pin repo lên `github.com/bhdat`.
