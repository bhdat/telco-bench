# 012 — `telco-bench`: Định vị Sản phẩm & Chiến lược Flagship OPC

- **Mã tài liệu**: `012`
- **Nhánh tài liệu**: `docs/projects/telco-bench/`
- **Trạng thái**: `Approved`
- **Người tạo**: Neon Medium
- **Ngày tạo**: 2026-12-22
- **Rà soát lần cuối**: —

---

## 1. Tổng quan Dự án Flagship

- **Tên dự án (Repo dự kiến)**: `github.com/bhdat/telco-bench`
- **Câu định vị (One-liner)**:
  > *An open, carrier-grade benchmark evaluating LLMs on real-world Telecommunications, Datacom, and Infrastructure Security engineering.*
- **Lợi thế cạnh tranh bất đối xứng (Unfair Advantage)**:
  - Phần lớn các benchmark AI hiện nay tập trung vào lập trình tổng quát (SWE-bench, HumanEval) hoặc toán/kiến thức phổ thông (MMLU, GPQA). Các bộ đề viễn thông học thuật ít ỏi thường chỉ là câu hỏi trắc nghiệm lý thuyết từ sách giáo khoa hoặc 3GPP spec.
  - `telco-bench` được thiết kế từ **14 năm kinh nghiệm triển khai & lãnh đạo kỹ thuật mạng cấp nhà mạng** (Viettel Group: Fixed Network Technical Dept, Infrastructure Security Division, Group Technical Dept; Huawei Technologies Vietnam: Datacom Team Leader & Southeast Asia Regional Specialist) — đánh giá **năng lực kỹ thuật thực chiến** chứ không chỉ thuộc lòng định nghĩa.

---

## 2. Chân dung Người dùng & Hệ sinh thái Tác động

| Nhóm đối tượng | Nhu cầu thực tế | Giá trị từ `telco-bench` |
| :--- | :--- | :--- |
| **Kỹ sư Mạng / Viễn thông / Datacom** | Muốn biết model nào (Claude, GPT, Gemini, DeepSeek, Qwen) đáng tin cậy nhất khi phân tích sự cố BGP/OSPF, thiết kế SRv6 hay kiểm tra cấu hình router. | Bảng xếp hạng công khai minh bạch kèm phân tích lỗi cụ thể theo từng miền nghiệp vụ. |
| **CTO / Giám đốc Hạ tầng Nhà mạng & Doanh nghiệp** | Cần cơ sở định lượng để chọn mô hình (API hoặc Self-hosted/On-prem) đưa vào quy trình NetOps/AIOps nội bộ. | Bộ test mở có thể tự chạy nội bộ (`pnpm dlx telco-bench run`) trên cả model cloud lẫn model local (Ollama/vLLM). |
| **Các phòng Lab AI & Nhà nghiên cứu** | Thiếu bộ đánh giá chuyên sâu cho ngành hạ tầng trọng yếu (Critical Infrastructure). | Tài liệu tham chiếu chuẩn mở, dễ trích dẫn trong paper và báo cáo kỹ thuật. |

---

## 3. Vòng lặp Tăng trưởng cho `buihuudat.com/articles` & OPC

`telco-bench` là cỗ máy tạo nội dung có **Information Gain cao nhất** cho `buihuudat.com`:
1. **Bài công bố (Launch Monograph)**: *Introducing `telco-bench`: Evaluating Frontier LLMs on Real-World Carrier Network Engineering* — công bố phương pháp luận và bảng xếp hạng `v0.1` của 6–8 model hàng đầu (Claude, GPT, Gemini, DeepSeek, Qwen, Llama).
2. **Chuỗi bài cập nhật định kỳ (Recurring Benchmarks)**: Mỗi khi có model mới ra mắt, chạy lại `telco-bench` trong 10 phút → xuất ngay bài phân tích chuyên sâu (*"Model X đạt bao nhiêu điểm trên bài toán BGP/SRv6 & Infrastructure Security?"*).
3. **Chuỗi bài Failure Modes**: Mổ xẻ những lỗi ảo giác nguy hiểm nhất của LLM khi thiết kế mạng hoặc viết cấu hình an ninh hạ tầng.
4. **Cơ hội OPC**: Tạo nền móng uy tín tuyệt đối để cung cấp dịch vụ tư vấn triển khai AI/AIOps an toàn cho doanh nghiệp viễn thông & hạ tầng, hoặc mở rộng sang bộ đề Private Enterprise Eval.
