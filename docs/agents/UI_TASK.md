# UI — Bố cục điện ảnh trên điện thoại

Nhánh `agent/ui`, worktree `wed2027-worktrees/ui`, cổng `4174`.

## Hiện trạng thực tế

`styles.css` quản lý khung bầu trời, hai biến thể nền hồ, Tiny dùng chung, chữ Playfair/Be Vietnam Pro/Charm, bố cục dọc trên màn hình hẹp và hai cột từ 850 px. Safe area và `100dvh` đã có. Phong bì và các trạng thái chuyển cảnh do CSS thể hiện. [CSS](../../styles.css)

## Những điểm chưa đạt

- Ở 320×568 trên Chrome, CTA mở đầu dịch khoảng 15 px khi lời chào dài xuống dòng. Khi gõ xong nút còn cách đáy viewport khoảng 7 px, bề rộng không tràn.
- Bản tùy chỉnh tên, thư và caption dài hơn mặc định, chế độ xoay ngang và bàn phím trong trình duyệt tích hợp chưa được kiểm tra đủ.

## Yêu cầu nâng cấp

1. Dành chỗ cho lời chào khi chưa gõ xong để CTA đứng yên ở màn hình điện thoại hẹp. Giữ tiêu đề và Tiny dễ nhìn.
2. Rà soát khoảng đệm, vùng bấm, focus và cuộn dọc tại 320, 390, 768 và 1440 CSS px. Ưu tiên pin, đồng hồ, thư và trường điều ước khi hiện bàn phím.
3. Cân lại sáng/tối và nhịp chữ để CTA không cạnh tranh với pháo hoa. Giữ chữ và thao tác rõ trong reduced motion. Nếu thay hình Tiny hoặc nền, giữ vị trí visor và hai biến thể nền.

## File được phép chỉnh sửa

- `styles.css`
- Khi cần cho bố cục, `assets/images/night-lake.webp`, `assets/images/night-lake-mobile.webp`, `assets/images/tiny.webp`

## File không được chỉnh sửa

`index.html`, `config.js`, `script.js`, `audio.js`, `night.js`, ảnh kỷ niệm, phông chữ, `tests/**`, tài liệu, cấu hình phát hành và mọi tệp ngoài danh sách cho phép.

## Interface cần tuân thủ

Giữ selector DOM, `data-go`, thuộc tính `hidden`, CSS state, biến màu/hướng mắt/parallax, vùng visor và tầng Canvas. Điều khiển phải ở trên lớp trang trí và có dấu focus rõ. [Interface DOM và CSS](./ARCHITECTURE.md#interface-dom-và-css)

## Tiêu chí nghiệm thu

- Tại 320×568 với nội dung mặc định, vị trí y của CTA trước và sau gõ lệch tối đa 2 CSS px. Sau gõ, nút nằm trong viewport và không đè lên Tiny hay lời thoại.
- Không tràn ngang ở bốn bề rộng đã nêu. Thư dài cuộn tới được nút tiếp theo. Các nút chính có vùng bấm tối thiểu 44×44 CSS px.
- Có ảnh đối chiếu mobile và desktop cho mở đầu, pháo hoa, thư và điều ước. Báo rõ kết quả nào đến từ mô phỏng hay thiết bị thật.
- Chuột, bàn phím và chạm vẫn đi trọn hành trình với các trạng thái cảnh đang có.
