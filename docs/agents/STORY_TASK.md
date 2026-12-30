# Story — Mạch kể và lời chúc của Tiny

Nhánh `agent/story`, worktree `wed2027-worktrees/story`, cổng `4176`.

## Hiện trạng thực tế

Câu gọi đầu đến từ `config.dialogue[0]`. Các dòng sau gõ dần, lời tạm biệt và nội dung thư cũng lấy từ config. Hỗ trợ ba ảnh kỷ niệm và tên người nhận qua `?to=`, tên đó xuất hiện ở lời đề thư. Header các cảnh và một phần microcopy là text tĩnh. Các trạng thái pin, giao thư, đồng hồ, gửi điều ước và chia sẻ có text khác do JS viết. [Config](../../config.js) · [HTML](../../index.html)

## Những điểm chưa đạt

- Cảnh kết lặp `365 ngày mới` ở heading và ngay đầu lời chúc. Một số chuyển đoạn có thể kể rõ hơn quan hệ giữa Tiny, lá thư và điều ước qua các dòng chữ sẵn có.
- Ảnh mặc định là minh họa, chưa phải kỷ niệm cá nhân. Các lựa chọn minh họa hoặc caption mới cần giữ đúng chủ thể ảnh và giới hạn bố cục điện thoại.
- Giọng điệu ở các trạng thái được viết trong JS khác phạm vi text tĩnh. Các đề xuất sửa lời ở đó cần bàn giao với chỉ dẫn selector và lời thay thế.

## Yêu cầu nâng cấp

1. Rà lại nhịp kể của tám cảnh theo trình tự mở lời, nạp pin, biết ơn, đón năm mới, trao thư, gửi điều ước, kết thúc. Tập trung vào tiêu đề và câu chuyển giữa các cảnh bằng những vị trí nội dung đang có.
2. Giữ nội dung bắt buộc trong brief gồm ba lời chào, bốn lời tạm biệt, sáu đoạn thư và hai lời chúc cuối. Giảm lặp ở tiêu đề tùy chọn, giữ giọng “Tiny/cậu” và dấu tiếng Việt. Cá nhân hóa tên người nhận và chữ ký qua cấu hình hiện có.
3. Rà lại caption và alt cho bộ ảnh mặc định. Ảnh bổ sung cần là tài nguyên có quyền sử dụng. Với vị trí do JS tạo động, gửi riêng danh sách đề xuất gồm selector, câu hiện tại, câu mới và bối cảnh xuất hiện.

## File được phép chỉnh sửa

- `config.js` phần `recipient`, `sender`, `dialogue`, `reflections`, `letter` và `memories`.
- `index.html` phần text tĩnh hiển thị, ví dụ heading, kicker hoặc lời dẫn. Tiêu đề trang, metadata, DOM, label điều khiển và thuộc tính giao tiếp giữ nguyên trong lượt này.
- Khi có tài nguyên phù hợp, `assets/images/memories.webp` hoặc ảnh trong `assets/images/story/`.

## File không được chỉnh sửa

`script.js`, `styles.css`, `night.js`, `audio.js`, `tests/**`, tài liệu, cấu hình phát hành, các khóa thời gian/âm thanh/màu trong `config.js` và các tệp ngoài phạm vi cho phép.

## Interface cần tuân thủ

Giữ schema config, ID/class, thứ tự cảnh, điểm nhận text động, nhãn ARIA, số 2026/2027 và `data-go`. Lời thoại, thư và caption là dữ liệu text. Ảnh tùy chỉnh dùng đường dẫn tương đối, `alt` và `caption`. Chỉ giữ `position` khi dùng triptych. Giữ câu/nhãn mà kiểm thử hiện tìm, gồm lời mời `cùng Tiny bước sang năm 2027`, nút `Đi thôi!`, nhãn `Thả điều ước` và câu `Happy New Year 2027!`. [Kiến trúc](./ARCHITECTURE.md) · [Kiểm thử](../../tests/browser.test.mjs)

## Tiêu chí nghiệm thu

- Đọc xuyên tám cảnh cho thấy một câu chuyện liền mạch, heading ở cảnh cuối không lặp nguyên mở đầu của lời chúc. Nội dung bắt buộc và hướng dẫn thao tác giữ nguyên ý.
- Tên tiếng Việt truyền qua URL vẫn hiển thị đúng ở thư. `sender` hiện đúng ở lời đề và chữ ký. Ảnh mặc định có alt đúng với ảnh, caption vừa bố cục 390 px, đường dẫn ảnh trả thành công.
- Bàn giao bảng nội dung thay đổi theo cảnh, có ảnh điện thoại của các cảnh đã chỉnh và ghi rõ mọi đề xuất text động cần Interaction xử lý sau.
