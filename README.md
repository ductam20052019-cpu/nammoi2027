# Tiny — Goodbye 2026, Hello 2027

Một câu chuyện giao thừa tương tác bằng HTML, CSS, Canvas và JavaScript. Thư mục `wed2027` có thể chạy độc lập và được tách khỏi dự án 20/10.

## Chạy trên máy

Chạy lệnh sau từ thư mục gốc của bản mã đang theo nhánh `main` trên GitHub. Dùng cùng commit với bản đã xuất bản khi cần đối chiếu lỗi trên web.

```sh
python -m http.server 4174 --bind 127.0.0.1 --directory .
```

Mở [Tiny trên máy](http://127.0.0.1:4174/). Lệnh này phục vụ trực tiếp thư mục gốc đang mở trong terminal. Đồng bộ worktree đó với `main` trước khi đối chiếu với Firebase Hosting. Nếu xem từ thư mục `dist`, chạy lại `node build.mjs` sau mỗi lần cập nhật để lấy JavaScript và tài nguyên mới.

## Kịch bản

1. Chạm nhẹ để đánh thức Tiny trong bóng tối. Khi Tiny hỏi tên, nhập tên hoặc biệt danh rồi nhấn Enter hay “Đi thôi!”. Bạn cũng có thể bỏ qua.
2. Giữ hoặc chạm nút để tăng năng lượng từ 0% đến 100% và mở cổng ánh sáng.
3. Đọc lời tạm biệt năm cũ giữa ánh sáng vàng. Nút tạm biệt làm số 2026 tan thành hạt.
4. Chờ đến giao thừa hoặc bấm “Trải nghiệm giao thừa ngay” để đếm từ 10 đến 1 cùng Tiny. Khi đến giao thừa hoặc kết thúc lượt đếm, chú dê đá văng chú ngựa và số 6, rồi số 7 nảy vào chỗ trống. Sau đó, bốn tên lửa bung hàng trăm hạt vàng thành số 2027 trên bầu trời, tiếp nối bằng loạt pháo hoa nhiều màu có đuôi sáng.
5. Máy bay giấy để lại vệt sáng và đáp xuống thành phong bì.
6. Bấm phong bì để phá dấu sáp, mở nắp và đọc thư. Có thể hiện ngay toàn bộ lời thư.
7. Viết và thả điều ước. Trang lưu tối đa 12 điều ước gần đây trong `localStorage` của trình duyệt đang mở.
8. Xem lại hành trình, chia sẻ liên kết và bật/tắt âm thanh.

## Cá nhân hóa

Tiny nhớ tên (tối đa 24 ký tự) hoặc lựa chọn bỏ qua trong `sessionStorage` của tab. Khi xem lại hoặc tải lại trang, đánh thức Tiny rồi chọn “Đổi tên” trong lúc Tiny chào. Nếu trình duyệt chặn lưu trữ, lựa chọn chỉ có hiệu lực đến khi tải lại trang.

Liên kết cũ có tham số `to` chỉ gợi ý tên trong ô nhập. Tên được nhập không gửi lên máy chủ. Nút chia sẻ luôn dùng địa chỉ gốc https://tiny-giao-thua-2027.web.app/.

Các mục dưới đây có thể chỉnh trong [config.js](./config.js).

| Thuộc tính | Tùy chỉnh |
| --- | --- |
| `sender` | Chữ ký trong thư. |
| `dialogue`, `reflections`, `letter` | Lời thoại, lời tạm biệt và từng đoạn thư. |
| `music.volume` | Mức âm lượng của nhạc nền. Nguồn MP3 nằm ở thẻ `background-music` trong `index.html` và phát sau khi đánh thức Tiny. |
| `colors` | Màu chủ đạo cho giao diện và hạt sáng. |

Khi bấm nút trải nghiệm hoặc xem lại, đồng hồ thực biến mất. Tiny đếm từ 10 đến 1, mỗi số một giây. Lượt đếm tạm dừng khi tab bị ẩn và không bị ngắt khi sang năm mới.

Nếu đang xem đồng hồ thực lúc 00:00 ngày 01/01/2027 (UTC+7), bạn sẽ thấy màn chuyển năm tự động bắt đầu. Nếu vào cảnh hoặc trở lại tab từ thời điểm đó, bạn sẽ thấy “Chào mừng năm 2027!” và nút “Trải nghiệm lại giao thừa”. Điều ước được lưu theo trình duyệt và địa chỉ website.

## Tham chiếu và tài nguyên

- Bản local `20-10-main` có cùng Git remote với repository tham chiếu. Trong bản đó, `index.html` và `original.html` giống nhau. `story.js` quản lý trạng thái cảnh, vị trí và chớp mắt, nạp pin từ 80% bằng một thao tác, rồi chạy CSS cất cánh và báo giao thư. `gift-letter.js` nhận sự kiện đến nơi, mở nắp rồi mới hiện thư. Logic nhạc cũ dùng đồng hồ phát và một mốc 9,7 giây. Bản Tiny 2027 giữ mắt cyan và miệng đặc trưng, chuyển sang nạp pin bằng giữ hoặc chạm, điều khiển cảnh bằng các thao tác rõ ràng và đồng bộ cao trào theo đồng hồ giao thừa. [Repository 20/10](https://github.com/ductam20052019-cpu/20-10)
- Nhạc nền dùng phần âm thanh từ tệp `balal.mp3.mp4`. Cảnh đếm ngược điều chỉnh âm lượng theo từng giây. Tiếng nút, sạc, mở giấy và thả đèn được tạo bằng Web Audio tại thời điểm tương tác. Pháo hoa giao thừa dùng ba mẫu hiệu ứng âm thanh riêng (tiếng phóng, tiếng nổ vang, tiếng lép bép; tạo bằng Sound, không chứa nhạc), được Web Audio phát đúng lúc Canvas phóng hoặc bung pháo, phân bố trái–phải và hạ nhạc nền trong khoảnh khắc nổ. Nút âm thanh, xem lại, đổi cảnh và ẩn tab đều được tôn trọng.
- Playfair Display, Be Vietnam Pro và Charm được phục vụ từ `assets/fonts/` cùng giấy phép OFL. Ảnh WebP nằm trong `assets/images/` và ảnh kỷ niệm được tải khi đến cảnh tương ứng.

### Ảnh trong bản V2

- `night-lake.webp` và `night-lake-mobile.webp` là hai khung nền thành phố ven nước với pháo hoa. `tiny.webp` là Tiny đội mũ đỏ, có vùng màn hình tối để ghép mắt tương tác. Ba tệp này đã có trong workspace trước khi tích hợp V2.

## Kiểm thử

Chạy trang xem thử ở cổng 4174, rồi mở một terminal khác trong cùng worktree.

```sh
node --check config.js
node --check script.js
node --check night.js
node --check audio.js
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node --test tests/browser.test.mjs
node --test tests/visitor.test.mjs
node --test tests/countdown.test.mjs
```

Có thể đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` để dùng Chrome có sẵn. Nếu Playwright nằm ở dự án khác, đặt `TINY_PLAYWRIGHT_MODULE` thành đường dẫn tuyệt đối tới `playwright/index.mjs`. Có thể đặt `TINY_TEST_URL` để thử địa chỉ khác. Trang được phục vụ trực tiếp từ các tệp tĩnh.

## Xuất bản trên Firebase Hosting

GitHub lưu mã nguồn trên nhánh `main`. Trang chính thức và liên kết chia sẻ đều dùng [Tiny 2027](https://tiny-giao-thua-2027.web.app/). Sau khi kiểm thử, tạo lại thư mục `dist` rồi triển khai lên site `tiny-giao-thua-2027` trong `firebase.json`.

```sh
node build.mjs
firebase deploy --only hosting --project tiny-giao-thua-2027
```
