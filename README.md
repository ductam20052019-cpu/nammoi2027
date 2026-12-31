# Tiny — Goodbye 2026, Hello 2027

Một câu chuyện giao thừa tương tác bằng HTML, CSS, Canvas và JavaScript. Thư mục `wed2027` có thể chạy độc lập và được tách khỏi dự án 20/10.

## Chạy trên máy

Chạy lệnh sau trong thư mục `wed2027`.

```sh
python -m http.server 4173 --bind 127.0.0.1
```

Mở [Tiny trên máy](http://127.0.0.1:4173/). Trang tĩnh sử dụng ES modules và được phục vụ qua HTTP. Python chỉ dùng để xem thử trên máy.

## Kịch bản

1. Chạm nhẹ để đánh thức Tiny trong bóng tối. Tiny nhìn theo chuột hoặc tay chạm, gõ lời chào rồi hé mở bầu trời giao thừa.
2. Giữ hoặc chạm nút để tăng năng lượng từ 0% đến 100% và mở cổng ánh sáng.
3. Đọc lời tạm biệt năm cũ giữa ánh sáng vàng. Nút tạm biệt làm số 2026 tan thành hạt.
4. Đồng hồ thực đếm tới 00:00 ngày 01/01/2027 theo giờ Việt Nam. Chế độ trải nghiệm đếm 10 giây. Tại mốc 0, chú dê đá văng chú ngựa và số 6, rồi số 7 nảy vào chỗ trống. Sau đó, bốn tên lửa bung hàng trăm hạt vàng thành số 2027 trên bầu trời, tiếp nối bằng loạt pháo hoa nhiều màu có đuôi sáng.
5. Máy bay giấy để lại vệt sáng và đáp xuống thành phong bì.
6. Bấm phong bì để phá dấu sáp, mở nắp và đọc thư. Có thể hiện ngay toàn bộ lời thư.
7. Viết và thả điều ước. Trang lưu tối đa 12 điều ước gần đây trong `localStorage` của trình duyệt đang mở.
8. Xem lại hành trình, chia sẻ liên kết và bật/tắt âm thanh.

## Cá nhân hóa

Các mục dưới đây có thể chỉnh trong [config.js](./config.js).

| Thuộc tính | Tùy chỉnh |
| --- | --- |
| `recipient`, `sender` | Tên người nhận và chữ ký. `?to=Ng%E1%BB%8Dc` đặt tên người nhận thành Ngọc. |
| `dialogue`, `reflections`, `letter` | Lời thoại, lời tạm biệt và từng đoạn thư. |
| `music.src`, `music.volume` | Đường dẫn âm thanh được phép sử dụng và mức âm lượng. Âm thanh mở sau thao tác đầu tiên. |
| `countdown.target` | Thời điểm ISO 8601 có độ lệch múi giờ. Mặc định là `2027-01-01T00:00:00+07:00`. |
| `countdown.experienceSeconds`, `countdown.defaultMode`, `countdown.allowExperience` | Thời lượng, chế độ khởi đầu và quyền chuyển sang trải nghiệm. `?mode=experience` mở đồng hồ trải nghiệm khi đến cảnh giao thừa. |
| `colors` | Màu chủ đạo cho giao diện và hạt sáng. |

Đồng hồ thực dùng giờ hệ thống trên thiết bị. Sau thời điểm giao thừa, cảnh chào năm mới hiện ngay và vẫn cho phép chạy lại phần đếm 10 giây. Liên kết chia sẻ mang theo tên người nhận trong URL. Điều ước được lưu theo trình duyệt và địa chỉ website.

## Tham chiếu và tài nguyên

- Bản local `20-10-main` có cùng Git remote với repository tham chiếu. Trong bản đó, `index.html` và `original.html` giống nhau. `story.js` quản lý trạng thái cảnh, vị trí và chớp mắt, nạp pin từ 80% bằng một thao tác, rồi chạy CSS cất cánh và báo giao thư. `gift-letter.js` nhận sự kiện đến nơi, mở nắp rồi mới hiện thư. Logic nhạc cũ dùng đồng hồ phát và một mốc 9,7 giây. Bản Tiny 2027 giữ mắt cyan và miệng đặc trưng, chuyển sang nạp pin bằng giữ hoặc chạm, điều khiển cảnh bằng các thao tác rõ ràng và đồng bộ cao trào theo đồng hồ giao thừa. [Repository 20/10](https://github.com/ductam20052019-cpu/20-10)
- Nhạc nền dùng phần âm thanh từ tệp `balal.mp3.mp4`. Cảnh đếm ngược điều chỉnh âm lượng theo từng giây. Tiếng nút, sạc, mở giấy và thả đèn được tạo bằng Web Audio tại thời điểm tương tác. Pháo hoa giao thừa dùng ba mẫu hiệu ứng âm thanh riêng (tiếng phóng, tiếng nổ vang, tiếng lép bép; tạo bằng Sound, không chứa nhạc), được Web Audio phát đúng lúc Canvas phóng hoặc bung pháo, phân bố trái–phải và hạ nhạc nền trong khoảnh khắc nổ. Nút âm thanh, xem lại, đổi cảnh và ẩn tab đều được tôn trọng.
- Playfair Display, Be Vietnam Pro và Charm được phục vụ từ `assets/fonts/` cùng giấy phép OFL. Ảnh WebP nằm trong `assets/images/` và ảnh kỷ niệm được tải khi đến cảnh tương ứng.

### Ảnh trong bản V2

- `night-lake.webp` và `night-lake-mobile.webp` là hai khung nền thành phố ven nước với pháo hoa. `tiny.webp` là Tiny đội mũ đỏ, có vùng màn hình tối để ghép mắt tương tác. Ba tệp này đã có trong workspace trước khi tích hợp V2.

## Kiểm thử

Chạy máy chủ local ở cổng 4173, rồi mở một terminal khác trong `wed2027`.

```sh
node --check config.js
node --check script.js
node --check night.js
node --check audio.js
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node --test tests/browser.test.mjs
```

Có thể đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` để dùng Chrome có sẵn. Nếu Playwright nằm ở dự án khác, đặt `TINY_PLAYWRIGHT_MODULE` thành đường dẫn tuyệt đối tới `playwright/index.mjs`. Có thể đặt `TINY_TEST_URL` để thử địa chỉ khác. Trang được phục vụ trực tiếp từ các tệp tĩnh.

## Xuất bản trên hosting tĩnh

Tiny dùng site riêng [tiny-giao-thua-2027.web.app](https://tiny-giao-thua-2027.web.app/) trên Firebase Hosting. Chạy các lệnh sau từ worktree `integration/v2` sau khi chỉnh sửa và kiểm thử. Nếu CLI yêu cầu đăng nhập, chạy `firebase login` bằng tài khoản có quyền trên dự án.

```sh
node build.mjs
firebase deploy --only hosting --project tiny-giao-thua-2027
```

`build.mjs` chỉ sao chép các tệp công khai vào `dist/`. Cấu hình Firebase xuất bản thư mục này.
