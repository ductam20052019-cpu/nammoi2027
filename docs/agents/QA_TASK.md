# QA — Hồi quy, ma trận trình duyệt và nghiệm thu

Nhánh `agent/qa`, worktree `wed2027-worktrees/qa`, cổng `4178`.

## Hiện trạng thực tế

`tests/browser.test.mjs` dùng Node và Playwright Chromium. Ba bài hiện có kiểm tra luồng desktop tám cảnh gồm âm thanh và replay, đồng hồ thực cắt mốc UTC+7, và luồng chạm 320×568 sau giao thừa với reduced motion, tên được chèn như text và storage bị chặn. Bản bàn giao đạt 3/3 trên Chrome và 3/3 trên Edge. [Suite hiện tại](../../tests/browser.test.mjs)

Các probe ngoài suite đã xác nhận fallback chia sẻ URL thủ công khi clipboard bị từ chối, lỗi ngày sai lúc khởi tạo, CTA dịch khoảng 15 px khi lời thoại gõ xong và chuyến bay hết timer khi mô phỏng tab ẩn. [Kết quả audit](./PROJECT_CONTEXT.md#kết-quả-kiểm-tra-và-việc-còn-mở)

## Những điểm chưa đạt

- Suite chưa cố định các phép tái hiện đã nêu ở dạng ca hồi quy. Luồng mobile thường và đo vị trí CTA trước/sau gõ chưa có trong suite.
- Chrome và Edge dùng cùng engine. Safari/WebKit, Messenger, Zalo và thiết bị thật chưa có kết quả. Native share trong bài touch là giả lập API, chưa phải thao tác share sheet của hệ điều hành.
- Canvas chưa có phép đo hiệu năng hoặc ca kiểm dừng/vẽ lại sau resize, tab ẩn và replay. Cần bằng chứng quan sát hoặc đo trước khi kết luận.

## Yêu cầu nâng cấp

1. Bổ sung kiểm tra độc lập cho URL chia sẻ thủ công, hai lần replay, chạm khi bật chuyển động và layout ở 320/390 px. Giữ phạm vi locator theo mục đích người dùng hoặc các ID giao diện công khai.
2. Tạo probe hồi quy cho ngày cấu hình sai, tab ẩn trong chuyến bay và lần phát media đầu bị từ chối. Dùng route override và stub trong browser context thay vì sửa source. Với lỗi có thật trên baseline, ghi cách tái hiện và đánh dấu ca chờ bản sửa. Khi tích hợp, kích hoạt phép kiểm tương ứng, thay vì hạ kỳ vọng để suite qua.
3. Lập ma trận tối thiểu Chrome/Edge desktop, mobile Chromium với chạm/reduced motion và checklist Safari, Messenger, Zalo trên thiết bị thật nếu có. Kiểm tra không tràn ngang, CTA, dấu tiếng Việt, focus, audio sau gesture, cắt mốc UTC+7, JSON/localStorage, native share thật khi có và replay.
4. Bàn giao bảng kết quả có môi trường, kích thước, config hoặc thời điểm giả lập, số lượng pass/fail và mã commit. Khi chưa có máy thật, ghi rõ chưa xác minh. Với Canvas, phối hợp nhận số đo từ Effects và xác minh lại trên bản tích hợp.

## File được phép chỉnh sửa

`tests/**`. Tài liệu kiểm thử và ma trận nghiệm thu của nhánh QA đặt trong `tests/`.

## File không được chỉnh sửa

`index.html`, `styles.css`, `script.js`, `config.js`, `night.js`, `audio.js`, `assets/**`, `README.md`, `docs/agents/**`, cấu hình phát hành và các tệp ngoài `tests/`.

## Interface cần tuân thủ

`node --test tests/browser.test.mjs` dùng `TINY_TEST_URL`, `TINY_PLAYWRIGHT_MODULE` và `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` khi có. Chạy máy chủ trong đúng worktree. `TINY_TEST_URL` của nhánh QA là `http://127.0.0.1:4178/`. Giữ cách chạy cũ khi không chỉ định biến. Giả lập thời gian theo deadline UTC+7 và cô lập mỗi test bằng browser context. [Hướng dẫn kiểm thử](../../README.md#kiểm-thử)

Trong PowerShell, có thể dùng Playwright cài sẵn ở workspace cha. Chạy từ worktree QA trong terminal thứ hai, sau khi mở máy chủ ở cổng 4178.

```powershell
$env:TINY_TEST_URL = 'http://127.0.0.1:4178/'
$env:TINY_PLAYWRIGHT_MODULE = (Resolve-Path '../../wedtang/node_modules/playwright/index.mjs').Path
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node --test tests/browser.test.mjs
```

## Tiêu chí nghiệm thu

- Ba bài baseline vẫn đạt. Có thêm kết quả cho các phép kiểm vượt baseline và cách chạy lại từ worktree.
- Ca phụ thuộc bản sửa được chỉ ra theo nhánh sở hữu và có kỳ vọng rõ. Trên bản tích hợp, các ca ấy được bật và chạy cùng suite hiện có.
- Bảng kết quả phân biệt Chromium, thiết bị giả lập, trình duyệt khác engine và điện thoại thật. Có bước tái hiện cho lỗi còn mở và số commit được kiểm tra.
- Nhánh QA chỉ thay đổi `tests/**`. Hồi quy sản phẩm được báo về agent sở hữu thay vì vá trực tiếp trong nhánh QA.
