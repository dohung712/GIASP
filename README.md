# BangGia Pro — Deal & Top 20%

Ứng dụng tĩnh chạy trên GitHub Pages, phân tích bảng giá Excel và dùng kho phiên / Google Sheets có sẵn để lưu lịch sử trên nhiều máy. Không cần API AI trả phí hoặc máy chủ Python.

## Sử dụng

1. Vào **So sánh giá**, chọn đúng ngành hàng và mẫu file; với `Mau In 58 A7 Ban Trai Nghiem.xls` chọn Điện thoại / mẫu 58. Upload vào ô N hoặc M. Mỗi lần upload tự tạo một phiên độc lập, giữ cả dữ liệu và cấu hình cột.
2. Trong **Deal & Top 20%**, bấm **Chọn phiên giá**, lọc theo ngày nhập và nhóm hàng rồi mở file cần kiểm tra. Có thể lọc tương tự trong **Kho phiên giá** để mở bảng hoặc chọn hai phiên đem so sánh. Đầu bảng hiển thị ngày áp dụng từ file và thời điểm tạo phiên theo giờ Việt Nam. Khi file thiếu ngày, tool dùng ngày tạo phiên làm mốc và ghi rõ căn cứ. Có thể chọn ngày đang xét cho lần phân tích hiện tại.
3. Chọn **Giá niêm yết** hoặc **Giá thực trả hôm trước**, xếp hạng theo **% giảm** hoặc **Số tiền giảm**.
4. Lọc hãng, khoảng giá và mức giảm ngay trên bảng. Khoảng giá dùng giá thực trả khi bật khoản giảm thêm, hoặc giá file theo cài đặt hiện tại. Mở **Bộ lọc khác** để xem ngành hàng, tồn kho và gộp mã model. Số lượng tồn lấy theo phạm vi đang chọn ở tab Tồn kho.
5. Chọn Top 20% theo % giảm hoặc tiền giảm rồi xuất ngay từ bảng. Excel có trang **Deal triển khai** để đọc nhanh, trang **Chi tiết & ưu đãi** để soát theo mã và trang **Nguồn & phạm vi**. CSV có thêm các cột giá và nhãn đã định dạng cho thiết kế.
6. Chọn **Xuất ảnh** rồi chọn mục đích. **Triển khai nội bộ** tạo ảnh có mã và tồn bán. **Triển khai truyền thông** tạo poster 1080 × 1350 cho từng sản phẩm, có thể thêm tên cửa hàng và ảnh thật. Gợi ý ưu tiên mã có tồn, sau đó xếp theo chỉ số đang chọn. Cả hai mục có xem trước, tải PNG và tải ZIP khi có nhiều ảnh.

## Quy tắc giá

- File A7: G = mã sản phẩm, A = tên, S = giá niêm yết nếu có, U = giá trong file, H = nội dung khuyến mãi. Mã SP lưu dạng chữ, giữ số 0 đầu.
- **Thực trả = U − khoản giảm tiền rõ ràng được nhận diện** khi bật tùy chọn trừ thêm. Ví dụ đã xác nhận: S 8.990.000, U 8.790.000, “PMH 250.000 hoặc giảm 200.000” → thực trả 8.590.000; giảm so với niêm yết 400.000.
- Chọn phương án giảm tiền trong câu “hoặc”, không cộng cả PMH lẫn tiền mặt. Không quy đổi quà, không tự cộng HS–SV, ngân hàng, trả góp, thu cũ, giảm dịch vụ, ưu đãi mua kèm hoặc các điều kiện chưa xác nhận.
- Nhận diện bằng quy tắc, không khẳng định hiểu được mọi cách viết khuyến mãi. Câu nhiều khoản giảm không rõ cách kết hợp được để nguyên giá và ghi cột cần kiểm tra. Ưu đãi riêng theo chiến dịch ngoài file **chưa được tự áp dụng**; cần cấu trúc và quy tắc cộng dồn của file chiến dịch trước khi bổ sung.
- Ảnh truyền thông ghi mốc niêm yết và số tiền tiết kiệm khi có giá niêm yết hợp lệ. Khoản giảm trực tiếp được ghi rõ khi áp dụng. Nếu ưu đãi cần rà soát, poster dùng giá file. Poster ghi ngày áp dụng trong file hoặc ghi ngày cập nhật giá theo ngày nhập nếu file thiếu ngày áp dụng.
- S trống: để trống giá so sánh / tiền giảm / % giảm. Không suy ra S = U và không xếp hạng mức giảm so với niêm yết cho mã đó.
- So hôm trước: chọn phiên upload cuối cùng **cùng ngành**, có ngày áp dụng đúng ngày liền trước. Phiên cũ chưa có ngày áp dụng thì đọc lại dữ liệu gốc; nếu vẫn không nhận diện được, dùng ngày tạo phiên theo giờ Việt Nam. Cả hai ngày dùng cùng lựa chọn trừ thêm khuyến mãi. Thiếu phiên / mã hôm trước → chưa có giá so sánh, không thay bằng ngày gần nhất.
- Top 20%: `ceil(20% × số mã/model có giảm dương sau bộ lọc)`. Không tính dòng thiếu giá mốc, không giảm hoặc tăng giá. Đổi cột sắp xếp chỉ đổi thứ tự trình bày; tiêu chí chọn top nằm ở mục Xếp hạng theo.
- Gộp model: dùng mã model của dữ liệu tồn kho, giữ riêng từng SKU nếu thiếu model; chọn biến thể có chỉ số giảm tốt nhất làm đại diện và cộng tồn các biến thể trong phạm vi lọc. Màu khác có thể có giá khác: ảnh/Excel luôn có mã SKU đại diện và số biến thể.
- Dòng trùng mã giống nhau được gộp. Tab Deal chặn xếp hạng file A7 có dòng trùng mã nhưng tên/giá/khuyến mãi khác nhau để người dùng kiểm tra nguồn.

## Đồng bộ miễn phí

Giữ nguyên kết nối Apps Script / Google Sheets hiện có trong `index.html`, không đưa file giá hoặc lịch sử kinh doanh lên repository công khai. Kho phiên lưu IndexedDB trên máy và đồng bộ qua Apps Script có capability `price_sessions_v1`. Bấm **Thử đồng bộ** trong Kho phiên giá để tải dữ liệu mới từ máy khác. Lưu trên máy thành công không đồng nghĩa đã đồng bộ: kiểm tra trạng thái của từng phiên.

Google Sheets / Apps Script có hạn mức dịch vụ và yêu cầu deployment còn hoạt động. GitHub Pages chỉ phục vụ giao diện; không phải cơ sở dữ liệu. Mã nguồn repo hiện không chứa backend của deployment Apps Script: cần giữ bản backend / quyền sở hữu deployment hiện tại để bảo trì. Không cần thay backend cho tab Deal: toàn bộ tính toán mới dùng các phiên đã lưu.

Mật khẩu giao diện tĩnh trong phiên bản hiện có chỉ là khóa màn hình, không bảo vệ dữ liệu backend. Quyền truy cập dữ liệu cần được quản lý ở deployment Apps Script / Google. Không đặt token GitHub hoặc khóa bí mật trong JavaScript công khai.

## Chạy / kiểm tra

```sh
python -m http.server 3000
node --test tests/deal-core.test.cjs
```

Mở `http://localhost:3000`. Không cần build; giữ thư mục `assets/` cạnh `index.html` khi triển khai Pages. Thư viện đọc/xuất Excel và biểu đồ tiếp tục dùng CDN như phiên bản trước.

Kiểm thử giao diện dùng Playwright (cài trong môi trường kiểm thử):

```sh
node tests/deal-browser.cjs
# Để kiểm tra thêm file thực tế ngoài repo:
GIASP_SAMPLE='/path/to/Mau In 58 A7 Ban Trai Nghiem.xls' node tests/deal-browser.cjs
```

Các request Apps Script trong kiểm thử bị thay bằng backend giả lập; không ghi dữ liệu thử vào Sheet thật. Không commit file giá, ảnh xuất hoặc bản sao lưu người dùng.
