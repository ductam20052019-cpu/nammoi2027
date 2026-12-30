# Tiny — Goodbye 2026, Hello 2027

Mốc đối chiếu là commit `a229e8b` (`Save Tiny 2027 website baseline`). Repository Tiny 2027 nằm trong `wed2027` và có lịch sử Git riêng. `20-10-main` là nguồn tham khảo cục bộ. Các đường dẫn trong tài liệu này tính từ gốc repository Tiny 2027, trừ đường dẫn Windows ghi đầy đủ.

## Mục tiêu và phạm vi

Website chúc năm mới bằng tiếng Việt, ưu tiên thao tác chạm và màn hình điện thoại. Người nhận đi qua tám cảnh với Tiny, có thể đón giao thừa theo giờ Việt Nam hoặc trải nghiệm ngay. Trang chạy bằng HTML/CSS/ES modules tĩnh. Playwright chỉ dùng khi kiểm thử. [README](../../README.md)

| Cảnh | Hành vi có ở mốc bàn giao |
| --- | --- |
| 01 Lời chào | Mắt Tiny nhìn theo chuột/chạm. Câu gọi mở đầu hiện ngay, các dòng sau gõ dần. Tương tác đầu tiên mở khóa âm thanh. |
| 02 Nạp năng lượng | Giữ hoặc chạm nhiều lần, Enter lặp lại cũng khả dụng. Pin lên 100%, có hạt sáng và nút đi qua cổng. |
| 03 Tạm biệt | Ba Polaroid mặc định, hỗ trợ ảnh riêng, parallax, lời nhắn hiện lần lượt và số 2026 tan thành hạt. |
| 04 Giao thừa | Đồng hồ dùng giờ thiết bị và mốc `2027-01-01T00:00:00+07:00`. Trải nghiệm mặc định 10 giây. Sau mốc, hiện chào 2027 và có thể thử lại đếm ngược. Canvas tạo số mới, pháo hoa, confetti và phản chiếu. |
| 05 Chuyến bay | Máy bay SVG, camera CSS, vệt Canvas và phong bì có thể mở khi máy bay đến. |
| 06 Bức thư | Dấu sáp, nắp 3D và thư trượt ra. Gõ từng dòng hoặc hiện toàn bộ. `?to=Ngoc` đặt tên trong lời đề thư. |
| 07 Điều ước | Hiệu ứng đèn trời. Lưu tối đa 12 điều ước trên trình duyệt và báo đúng khi lưu bị chặn. Có thể đi tiếp ngay. |
| 08 Kết thúc | Lời chúc, xem lại và chia sẻ qua hệ thống, clipboard hoặc trường URL thủ công. Nút âm thanh ở đầu trang xuyên suốt hành trình. |

## Kết quả kiểm tra và việc còn mở

- `node --check` đạt cho bốn module JavaScript và tệp kiểm thử. Playwright đạt 3/3 trên Chrome và 3/3 trên Edge, cùng engine Chromium trên Windows. Kiểm tra gồm luồng tám cảnh, âm thanh, thao tác chạm 320×568, giờ Việt Nam trước/sau mốc, reduced motion, tên người nhận, lưu điều ước, chia sẻ và xem lại.
- Khi thay `countdown.target` thành `invalid-date` qua Playwright, trang báo `Invalid time value` ngay khi khởi tạo. Nút mở đầu không chuyển cảnh. Giao cho Interaction.
- Tại 320×568, CTA mở đầu dịch từ y≈502 xuống y≈517 CSS px khi lời thoại gõ xong. Đáy nút ở y≈561, bề rộng không tràn. Giao cho UI.
- Khi mô phỏng `document.hidden` và phát `visibilitychange` giữa chuyến bay, CSS tạm dừng trong khi timeout vẫn cho hiện phong bì. Giao cho Interaction.
- Khi mô phỏng trình duyệt thiếu native share và clipboard bị từ chối, trường URL thủ công hiện đúng liên kết có tên người nhận.
- Safari/WebKit, Messenger và Zalo, âm thanh và hiệu năng trên điện thoại thật còn chờ xác minh. Profile chạm Chromium chưa đại diện cho các trình duyệt hoặc thiết bị đó.
- Nhạc hiện dùng `assets/audio/spring-in-bloom.mp3` có sẵn từ bản 20/10. Bản nhạc tạo trước đó chưa xuất vào workspace. Các tiếng tương tác chạy bằng Web Audio. [Nguồn tài nguyên](../../README.md#tham-chiếu-và-tài-nguyên)
- `firebase.json` dùng thư mục gốc làm thư mục công khai và chưa loại `docs/**`. Trước khi xuất bản, Tech Lead kiểm tra danh sách file công khai và tách tài liệu làm việc khỏi artifact. Việc này thuộc bước chuẩn bị phát hành. [Cấu hình Hosting](../../firebase.json)

## Mở workspace

Chọn thư mục tương ứng làm workspace trong Codex hoặc Antigravity. Mỗi phiên agent dùng một thư mục và nhánh riêng. Thư mục cha của năm worktree là `C:/Users/ASUS/Downloads/wedthietkethu/wed2027-worktrees`.

| Agent | Thư mục con | Nhánh | Cổng local | Tệp giao việc |
| --- | --- | --- | --- | --- |
| UI | `ui` | `agent/ui` | 4174 | [UI_TASK.md](./UI_TASK.md) |
| Effects | `effects` | `agent/effects` | 4175 | [EFFECTS_TASK.md](./EFFECTS_TASK.md) |
| Story | `story` | `agent/story` | 4176 | [STORY_TASK.md](./STORY_TASK.md) |
| Interaction | `interaction` | `agent/interaction` | 4177 | [INTERACTION_TASK.md](./INTERACTION_TASK.md) |
| QA | `qa` | `agent/qa` | 4178 | [QA_TASK.md](./QA_TASK.md) |

Tại mỗi worktree, đối chiếu `git branch --show-current` và chạy `python -m http.server PORT --bind 127.0.0.1` với cổng trong bảng. Mở `http://127.0.0.1:PORT/`. Cổng riêng giúp tách origin và localStorage giữa các bản chạy.

Prompt bàn giao có thể dùng nguyên văn, thay tên tệp theo bảng.

> Đọc `docs/agents/PROJECT_CONTEXT.md`, `docs/agents/ARCHITECTURE.md` và `docs/agents/TÊN_TASK.md`. Thực hiện nhiệm vụ trên nhánh hiện tại trong phạm vi tệp được giao. Kiểm thử ở cổng của worktree, commit local và báo hash, các tệp đã sửa, kết quả và việc còn mở.

## Điều phối tích hợp

- Năm agent bắt đầu từ cùng commit bàn giao. UI sở hữu CSS, Effects sở hữu Canvas, Story sở hữu nội dung, Interaction sở hữu điều phối và âm thanh, QA sở hữu kiểm thử. [Kiến trúc và giao diện](./ARCHITECTURE.md)
- Trước khi commit, đối chiếu `git status --short` và `git diff --name-only` với phạm vi tệp của task. Khi cần sửa ngoài phạm vi, gửi đề xuất ghi rõ tệp, interface và lý do để Tech Lead phân công. Giữ riêng worktree của mỗi agent.
- Tech Lead nhận các commit local, kiểm tra danh sách file thay đổi, tích hợp từng nhánh ứng dụng rồi ghép QA và chạy lại toàn bộ. Những ca hồi quy phụ thuộc bản sửa được ghi trạng thái riêng cho tới khi có bản tích hợp.
- Các agent làm việc local, không push, không deploy và không tự merge vào `main`. Repository và Hosting 20/10 là dự án riêng.
