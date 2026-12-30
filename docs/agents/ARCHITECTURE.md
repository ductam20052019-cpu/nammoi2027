# Kiến trúc Tiny 2027

Tài liệu mô tả mã tại `a229e8b`. Các thay đổi mong muốn nằm trong từng tệp nhiệm vụ.

## Điểm vào và phụ thuộc

| Tệp | Vai trò |
| --- | --- |
| [index.html](../../index.html) | Nạp CSS và `script.js` qua ES module. Chứa tám section, Canvas, Tiny dùng chung, tiến độ và template phong bì. |
| [script.js](../../script.js) | Nhập `config.js`, `night.js`, `audio.js`. Điều phối DOM, điều hướng, thời gian, tương tác, lưu và chia sẻ. |
| [config.js](../../config.js) | Export default object cho nội dung, tài nguyên, đồng hồ và bảng màu. |
| [night.js](../../night.js) | Export `NightEffects`. Quản lý Canvas, ResizeObserver, requestAnimationFrame, chữ số hạt, pháo hoa, sao băng, vệt bay và đèn trời. |
| [audio.js](../../audio.js) | Export `Soundtrack`. Quản lý audio loop, âm lượng, mute, visibility và tiếng tương tác qua Web Audio. |
| [styles.css](../../styles.css) | Bố cục, phông cục bộ, responsive, safe area, CSS animation và reduced motion. |
| [tests/browser.test.mjs](../../tests/browser.test.mjs) | Node test runner dùng Playwright qua máy chủ HTTP có sẵn. |

## Điều hướng và vòng đời

`intro → charge → memories → countdown → flight → letter → wishes → final`. Replay quay về `intro`. Xử lý nút `data-go` được ủy quyền ở `#stage`. Những nút theo ngữ cảnh như đổi đồng hồ, hiện toàn bộ thư, gửi điều ước và chia sẻ có listener riêng.

`go(name, immediate = false)` khóa chuyển cảnh, dừng scope cũ, reset hướng nhìn, đổi `hidden` và `.current`, cập nhật `#stage[data-scene]`, tiến độ và focus heading, rồi gọi starter của cảnh mới. `SceneScope.on()` dùng AbortSignal cho listener. `SceneScope.after()` đăng ký timer để hủy khi rời cảnh. Countdown có timeout tick và scope hiệu ứng riêng. Listener root về âm thanh, visibility và hướng mắt tồn tại suốt phiên. Khi tab ẩn, CSS nhận `.tab-hidden`, Canvas hủy vòng vẽ và audio tạm dừng. Các timeout thông thường như chuyến bay vẫn trôi theo thời gian thực.

## Interface DOM và CSS

- Giữ ID tám cảnh, thứ tự và đích `data-go`. Giữ `hidden`, `tabindex="-1"` ở heading nhận focus, cùng nhãn và quan hệ ARIA của điều khiển.
- Giữ `#stage`, `#night`, `.tiny`, `.plane`, `#envelope-template`, `#memories-title`, `#new-year` và các ID điều khiển trong [HTML](../../index.html). Canvas quy đổi vị trí phần tử từ `getBoundingClientRect()` sang hệ tọa độ Canvas.
- CSS nhận `.current`, `.departing`, `.charged`, `.dissolving`, `.celebrating`, `.flying`, `.opening`, `.wish-launched` và `.tab-hidden`. Các trạng thái con gồm `.running`, `.pending`, `.forming`, `.pulse`. JS ghi `--eye-x`, `--eye-y` lên Tiny, `--px`, `--py` lên Polaroid và `--tile` lên ảnh triptych. Năm biến màu lấy từ `config.colors` với giá trị mặc định trong CSS. Canvas là lớp trang trí có `aria-hidden`, lớp phủ dùng `pointer-events:none`.
- `#real-clock` có bốn phần tử `b` theo thứ tự ngày, giờ, phút, giây. `#experience-clock` có một `b`. `#chapter span` nhận số cảnh, `#chapter-name` nhận tên, mỗi `.chapter-track i` tương ứng một cảnh.
- Nội dung trong `#greeting-hook`, `#greeting`, `#greeting-accessible`, `#reflections`, `#memory-photos`, `#recipient`, `#letter-copy`, `#signature`, `#charge-message`, `#flight-message`, `#wish-status` và `#share-status` được JS điền. Hai phong bì được clone từ cùng một template.

## Interface JavaScript

| Module | Giao diện caller đang dùng |
| --- | --- |
| `NightEffects` | `new NightEffects(canvas, motionMediaQuery, config.colors)`. `pointFor(element)` trả `{x,y}` theo pixel CSS của Canvas. `sparks(x,y,amount?,power?)`, `dissolve(element)`, `form(element)`, `fireworks(grand?)`, `planeTrail(element)`, `lantern(element)`, `restoreLanterns(count)`. `clearScene(keepMorph?)` giữ điểm morph khi truyền `true` lúc đi từ memories sang countdown. |
| `Soundtrack` | `new Soundtrack(config.music, muted)`, `unlock()`, `setMuted(boolean)`, `setLevel(number)`, `syncVisibility()`, `cue(name,intensity?)`. Tên cue đang dùng gồm `tap`, `charge`, `count`, `fireworks`, `letter`, `wish`. Caller đọc `muted` và `music` khi cập nhật nút âm thanh và replay. |
| `config` | `recipient`, `sender` là string. `dialogue[0]` hiện ngay, các phần tử sau vào typewriter. `reflections` và `letter` là mảng string. Tối đa ba `memories` có `src`, `alt`, `caption`, `position` 0–2 tùy chọn cho triptych. `music` có `src`, `volume`. `countdown` có `target`, `experienceSeconds`, `defaultMode`, `allowExperience`. |

`?to=` được trim, lọc ký tự điều khiển và lấy tối đa 48 code point trước khi chèn bằng `textContent` vào lời đề thư. `?mode=experience` chọn trải nghiệm nếu cấu hình cho phép. Countdown dùng `Date.now()` với deadline tuyệt đối. Nhãn hiển thị theo `Asia/Ho_Chi_Minh`. Một ngày sai trong config hiện có thể làm ứng dụng lỗi ở bước định dạng nhãn, trước khi khởi tạo scene.

`localStorage` lưu `tiny-2027:muted` dạng boolean, và `tiny-2027:wishes` dạng mảng `{text, at}` với `at` là ISO string, giới hạn 12 bản ghi. Các đèn cũ được phục hồi theo số lượng tối đa bảy. Lỗi storage được xử lý cục bộ. Chia sẻ giữ URL hiện tại, thử native share, clipboard rồi trường URL thủ công.

## Quyền sở hữu

| Agent | Phạm vi ghi | Giao diện cần giữ |
| --- | --- | --- |
| UI | `styles.css`, `assets/images/night-lake.webp`, `assets/images/night-lake-mobile.webp`, `assets/images/tiny.webp` | DOM, CSS state, vùng visor Tiny |
| Effects | `night.js` | `NightEffects` và tọa độ pixel CSS |
| Story | Phần nội dung trong `config.js`, text tĩnh trong `index.html`, `assets/images/memories.webp`, ảnh dưới `assets/images/story/` | Schema config, selector DOM và cấu trúc điều hướng |
| Interaction | `script.js`, `audio.js` | Vòng đời cảnh, `Soundtrack`, selector DOM và CSS state |
| QA | `tests/**` | Hành vi người dùng, HTTP local và cách chạy suite |

Với thay đổi cần cả caller lẫn callee, agent gửi đề xuất cho Tech Lead để sắp thứ tự tích hợp. `README.md`, cấu hình phát hành và tài liệu bàn giao dùng để tham chiếu trong lượt làm song song. [Điều phối](./PROJECT_CONTEXT.md#điều-phối-tích-hợp)
