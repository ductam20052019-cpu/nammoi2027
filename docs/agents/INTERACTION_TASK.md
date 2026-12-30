# Interaction — Điều hướng, vòng đời và âm thanh

Nhánh `agent/interaction`, worktree `wed2027-worktrees/interaction`, cổng `4177`.

## Hiện trạng thực tế

`script.js` quản lý tám starter, scope listener/timer, dữ liệu URL, pin, đồng hồ, điều ước, chia sẻ và replay. `audio.js` mở khóa media theo tương tác, dùng nhạc cục bộ và xử lý fade/mute bằng gain khi có Web Audio. Các đường đi mặc định, deadline UTC+7, trạng thái sau giao thừa và fallback chia sẻ đã chạy qua Chromium. [Điều phối](../../script.js) · [Âm thanh](../../audio.js)

## Những điểm chưa đạt

- Lỗi tái hiện. Đổi phản hồi `config.js` thành `countdown.target = 'invalid-date'` trong Playwright. `Intl.DateTimeFormat.formatToParts()` ném `Invalid time value` khi khởi tạo, khiến các nút không được gắn hành vi.
- Lỗi đồng bộ tái hiện bằng mô phỏng. Phát `visibilitychange` với `document.hidden = true` khi đang bay. CSS và Canvas tạm dừng nhưng timeout trong `flight()` vẫn chuyển sang phong bì.
- Theo luồng mã hiện tại, listener của lần tương tác đầu tự gỡ ngay sau khi gọi `unlock()`, trong khi `play()` có thể bị từ chối. Các tương tác thông thường kế tiếp chưa gọi lại `unlock()` qua đường đó. Cần kiểm tra riêng việc phục hồi khi lần phát đầu thất bại, tránh suy rộng thành lỗi mặc định trên Safari.

## Yêu cầu nâng cấp

1. Kiểm tra deadline trước khi dựng nhãn. Giữ deadline hợp lệ có offset rõ ràng và hành vi múi giờ hiện tại. Với giá trị cấu hình sai, dùng mốc mặc định UTC+7 của Tiny 2027 hoặc trạng thái dự phòng có thể đọc, đồng thời giữ các cảnh và chế độ trải nghiệm hoạt động.
2. Sắp lại việc kết thúc chuyến bay sau khi tab ẩn để hiệu ứng và thời điểm phong bì xuất hiện đồng nhất. Giữ countdown thực chạy theo deadline tuyệt đối khi tab ẩn. Hủy timer và listener của cảnh cũ đúng lúc khi chuyển cảnh hoặc replay.
3. Cho phép lần tương tác tin cậy tiếp theo thử phát lại sau khi `play()` bị từ chối tạm thời. Bắt đầu âm thanh sau thao tác, giữ mute qua replay và xử lý trường hợp audio unavailable mà vẫn đi hết hành trình. Giữ fade và tiếng tương tác hiện có.
4. Kiểm tra thao tác giữ rồi nhả hoặc hủy, chạm nhanh, Enter, mất focus và nhấn đúp nút chuyển cảnh. Chỉ sửa hồi quy quan sát được. Gửi trường hợp cần thêm kiểm thử cho QA để nhánh này giữ phạm vi.

## File được phép chỉnh sửa

`script.js`, `audio.js`.

## File không được chỉnh sửa

`index.html`, `styles.css`, `config.js`, `night.js`, `assets/**`, `tests/**`, tài liệu, cấu hình phát hành và mọi tệp ngoài danh sách cho phép.

## Interface cần tuân thủ

Giữ ID, `data-go`, thứ tự cảnh, các CSS state, API `NightEffects` và public surface của `Soundtrack`. Giữ `?to=`, `?mode=experience`, chèn tên bằng text, cấu trúc `tiny-2027:wishes` và `tiny-2027:muted`, giữ URL hiện tại khi chia sẻ. Trạng thái sẵn sàng phải làm việc cả khi CSS dùng reduced motion. [Kiến trúc](./ARCHITECTURE.md)

## Tiêu chí nghiệm thu

- Ngày cấu hình sai không làm ứng dụng chết. Đi tới đồng hồ được, hồi phục theo cách được ghi trong bàn giao, và nếu trải nghiệm được bật thì vẫn có thể tiếp tục đến cảnh kết.
- Nhánh thời gian hợp lệ đạt thử nghiệm ngay trước, đúng và sau mốc giao thừa. Chế độ trải nghiệm vẫn bắt đầu từ giá trị đã cấu hình. Đổi tab trong lúc countdown không làm mốc thật trôi sai.
- Khi chuyển tab giữa chuyến bay, người dùng trở lại thấy trình chiếu và phong bì ở trạng thái nhất quán, mỗi lượt đến chỉ mở được một lần. Replay đưa pin về 0 và không giữ timer cũ.
- Mô phỏng từ chối lần `play()` đầu cho thấy lần thao tác tin cậy sau có thể phục hồi và mute vẫn được tôn trọng. Không có autoplay có tiếng trước tương tác.
- Chạy lại suite hiện có và bàn giao phép thử bổ sung, nêu rõ điều kiện mô phỏng so với trình duyệt thật.
