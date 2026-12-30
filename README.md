# Tiny — Goodbye 2026, Hello 2027

Một câu chuyện giao thừa tương tác bằng HTML, CSS, Canvas và JavaScript. Thư mục `wed2027` có thể chạy độc lập và được tách khỏi dự án 20/10.

## Chạy trên máy

Chạy lệnh sau trong thư mục `wed2027`.

```sh
python -m http.server 4173 --bind 127.0.0.1
```

Mở [Tiny trên máy](http://127.0.0.1:4173/). Trang tĩnh sử dụng ES modules và được phục vụ qua HTTP. Python chỉ dùng để xem thử trên máy.

## Kịch bản

1. Tiny chớp mắt, nhìn theo chuột hoặc chạm và gõ từng dòng chào.
2. Giữ hoặc chạm nút để tăng năng lượng từ 0% đến 100% và mở cổng ánh sáng.
3. Đọc lại lời nhắn năm cũ giữa ba ảnh Polaroid. Nút tạm biệt làm số 2026 tan thành hạt.
4. Đồng hồ thực đếm tới 00:00 ngày 01/01/2027 theo giờ Việt Nam. Chế độ trải nghiệm đếm 10 giây. Tại mốc 0, các hạt tạo số 2027 cùng pháo hoa, confetti, sao băng và phản chiếu trên hồ.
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
| `memories` | Tối đa ba ảnh. Với ảnh riêng, đặt `src`, `alt`, `caption` và bỏ `position`. `position: 0/1/2` dành cho các ô của bộ ba ảnh mặc định. |
| `music.src`, `music.volume` | Đường dẫn âm thanh được phép sử dụng và mức âm lượng. Âm thanh mở sau thao tác đầu tiên. |
| `countdown.target` | Thời điểm ISO 8601 có độ lệch múi giờ. Mặc định là `2027-01-01T00:00:00+07:00`. |
| `countdown.experienceSeconds`, `countdown.defaultMode`, `countdown.allowExperience` | Thời lượng, chế độ khởi đầu và quyền chuyển sang trải nghiệm. `?mode=experience` mở đồng hồ trải nghiệm khi đến cảnh giao thừa. |
| `colors` | Màu chủ đạo cho giao diện và hạt sáng. |

Đồng hồ thực dùng giờ hệ thống trên thiết bị. Sau thời điểm giao thừa, cảnh chào năm mới hiện ngay và vẫn cho phép chạy lại phần đếm 10 giây. Liên kết chia sẻ mang theo tên người nhận trong URL. Điều ước được lưu theo trình duyệt và địa chỉ website.

## Tham chiếu và tài nguyên

- Bản local `20-10-main` có cùng Git remote với repository tham chiếu. Trong bản đó, `index.html` và `original.html` giống nhau. `story.js` quản lý trạng thái cảnh, vị trí và chớp mắt, nạp pin từ 80% bằng một thao tác, rồi chạy CSS cất cánh và báo giao thư. `gift-letter.js` nhận sự kiện đến nơi, mở nắp rồi mới hiện thư. Logic nhạc cũ dùng đồng hồ phát và một mốc 9,7 giây. Bản Tiny 2027 giữ mắt cyan và miệng đặc trưng, chuyển sang nạp pin bằng giữ hoặc chạm, điều khiển cảnh bằng các thao tác rõ ràng và đồng bộ cao trào theo đồng hồ giao thừa. [Repository 20/10](https://github.com/ductam20052019-cpu/20-10)
- Nhạc nền piano *Spring in Bloom* của valeriigomeniuk, từ bản local của dự án 20/10. Cảnh đếm ngược điều chỉnh âm lượng theo từng giây. Tiếng nút, sạc, mở giấy, thả đèn và pháo hoa được tạo bằng Web Audio tại thời điểm tương tác. [Nguồn nhạc và giấy phép Pixabay](https://pixabay.com/music/solo-piano-spring-in-bloom-495309/)
- Playfair Display, Be Vietnam Pro và Charm được phục vụ từ `assets/fonts/` cùng giấy phép OFL. Ảnh WebP nằm trong `assets/images/` và ảnh kỷ niệm được tải khi đến cảnh tương ứng.

### Hình do ImageGen tích hợp tạo

- `night-lake.webp` và `night-lake-mobile.webp` dùng cùng cảnh gốc. Prompt yêu cầu hồ núi dưới trời đêm xanh tím, phản chiếu dịu, dãy núi nhiều lớp và khoảng tối bên trái để đặt chữ, không có nhân vật, mặt trăng, pháo hoa hay chữ.
- `tiny.webp` dùng prompt robot đồ chơi 3D màu kem và tím nhạt, nhìn chính diện, màn hình tối để ghép mắt tương tác, ngôi sao vàng trên ngực và mũ tiệc tím có chóp sao, nền trong suốt.
- `memories.webp` dùng prompt một bộ ba ảnh phim liền cạnh, gồm bình minh đồi sương Đà Lạt, phố đèn lồng Hội An và bờ biển Việt Nam dưới mây hồng. Ba ảnh là minh họa mặc định và có thể thay bằng ảnh cá nhân.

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

**GitHub Pages.** Đưa `index.html`, `styles.css`, `*.js`, `favicon.svg` và `assets/` lên một repository mới. Trong **Settings → Pages**, chọn **Deploy from a branch**, nhánh chứa site và thư mục **/(root)**. [Hướng dẫn GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

**Firebase Hosting.** Tạo project Firebase riêng cho Tiny 2027 và cài Firebase CLI. Trong `wed2027`, đăng nhập bằng `firebase login`. Sau đó thay `ID_PROJECT_2027` bằng ID project mới trong lệnh bên dưới. `firebase.json` trỏ Hosting tới thư mục hiện tại. [Hướng dẫn Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart)

```sh
firebase deploy --only hosting --project ID_PROJECT_2027
```
