# Effects — Canvas và cao trào giao thừa

Nhánh `agent/effects`, worktree `wed2027-worktrees/effects`, cổng `4175`.

## Hiện trạng thực tế

Canvas `#night` vẽ sao, sao băng, hạt nạp pin, chữ số 2026/2027, rocket, pháo hoa, confetti, phản chiếu, vệt bay và đèn trời. `NightEffects` có profile thiết bị nhẹ, giới hạn kích thước backing store và hạt, hủy requestAnimationFrame khi tab ẩn và tắt hiệu ứng động ở reduced motion. Camera, Tiny và phong bì thuộc CSS. [Canvas](../../night.js)

## Những điểm chưa đạt

- Vụ nổ hiện dùng mẫu tỏa theo vòng với vận tốc ngẫu nhiên. Nhịp nổ và tàn có thể phân lớp rõ hơn. Phản chiếu hiện là nét ngang được chiếu ở đáy Canvas.
- `yearPoints()` raster chữ vào Canvas phụ từ kích thước/tâm DOM. Chưa có đối chiếu điểm tụ với chữ DOM qua nhiều viewport hoặc khi font tải muộn. Resize giữa morph hiện scale tọa độ đã có.
- Baseline đã chạy trên Chromium. Hiệu năng trên điện thoại thật và số đo frame time còn cần kiểm chứng.

## Yêu cầu nâng cấp

1. Đối chiếu chữ hạt với heading 2026/2027 trên desktop và mobile. Khi viewport đổi trong lúc tụ số, cập nhật điểm đích để giữ khớp với chữ. Duy trì hành trình số 2026 tan thành hạt rồi tụ lại thành 2027.
2. Phân biệt rõ rocket, nổ chính, đuôi tia và phản chiếu, vẫn đọc được chữ và CTA. Chỉ đổi động học và phối màu trên Canvas.
3. Đo baseline và nhánh mới trong cao trào trên cùng trình duyệt, thiết bị và kích thước. Báo viewport, profile, kích thước backing store và frame time quan sát. Giữ một vòng vẽ, giới hạn hạt và pause khi tab ẩn.

## File được phép chỉnh sửa

`night.js`.

## File không được chỉnh sửa

`index.html`, `styles.css`, `script.js`, `audio.js`, `config.js`, `assets/**`, `tests/**`, tài liệu, cấu hình phát hành và mọi tệp ngoài danh sách cho phép.

## Interface cần tuân thủ

Giữ constructor và cách gọi `NightEffects`, tọa độ pixel CSS do `pointFor()` trả, `clearScene(true)` khi chuyển từ memories sang countdown, và ý nghĩa `fireworks(true)`. Giữ các phương thức nhận phần tử DOM. Nếu cần giao diện mới để khớp tiếng nổ theo Canvas, gửi đề xuất cho Tech Lead thay vì đổi caller cùng lúc. [Interface JavaScript](./ARCHITECTURE.md#interface-javascript)

## Tiêu chí nghiệm thu

- Ở 390×844 và 1440×900, điểm kết thúc tạo số 2027 đọc được và trùng vùng chữ khi heading hiện. Resize giữa hiệu ứng không để lại hình ở vị trí cũ.
- Có các lớp rocket, nổ, tia tàn và phản chiếu phân biệt được qua clip hoặc ảnh tuần tự. CTA còn rõ và Canvas luôn đứng sau tương tác.
- Giữ ngân sách backing store khoảng 1,5 triệu pixel của baseline. Profile nhẹ giữ số hạt động tương đương giới hạn 420 hiện hành hoặc thấp hơn. Báo phép đo trước/sau và điều kiện đo.
- Reduced motion và tab ẩn không duy trì vòng vẽ động. Sau chuyển cảnh hoặc xem lại không còn hạt và vệt bay cũ.
