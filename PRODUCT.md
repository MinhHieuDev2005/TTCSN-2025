# CreaTShop

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

| Nhóm | Công việc chính | Dấu hiệu thành công |
| --- | --- | --- |
| Customer — người mua giày trực tuyến | Tìm giày theo nhu cầu, chọn đúng màu và cỡ còn hàng, đặt hàng, thanh toán và theo dõi đơn. | Người mua tìm được đôi giày phù hợp, biết mình đang đặt biến thể nào, cần trả bao nhiêu và kết quả thanh toán ra sao. |
| Admin — quản trị viên cửa hàng | Quản lý sản phẩm, danh mục, tồn kho theo biến thể, đơn hàng và tài khoản khách hàng. Trả lời hội thoại hỗ trợ và theo dõi số liệu kinh doanh. | Quản trị viên nhận ra việc cần xử lý, tìm đúng bản ghi và thực hiện đúng thao tác trong phạm vi quyền hạn. |

## Product Purpose

CreaTShop giúp người mua tìm giày bằng tiếng Việt ngay cả khi chưa biết tên sản phẩm. Tìm kiếm kết hợp từ khóa và ngữ nghĩa. Khi người mua yêu cầu cả màu, cỡ và tình trạng còn hàng, các điều kiện phải khớp trên cùng một biến thể. Gợi ý sản phẩm hỗ trợ khách khám phá lựa chọn tương tự hoặc phù hợp với lịch sử tương tác. Khách có thể đặt hàng COD hoặc thanh toán qua VNPay theo cấu hình của hệ thống.

## Operating Context

Khu vực Admin gồm bảng điều khiển, sản phẩm và tồn kho, danh mục, đơn hàng, tài khoản khách hàng, hội thoại hỗ trợ và điều hướng giữa các màn hình. Đánh giá thiết kế theo công việc thực tế, chẳng hạn từ số liệu tồn kho tìm đến đúng màu và cỡ cần kiểm tra, hoặc xác định đơn nào đang chờ xử lý.

## Capabilities and Constraints

- Giữ nguyên toàn bộ chức năng, hợp đồng API, phân quyền, logic nghiệp vụ và dữ liệu thực tế khi thiết kế lại. Backend quyết định giá trị đơn, trạng thái thanh toán và tồn kho khả dụng.
- Giữ đúng ý nghĩa của từng chỉ số, phạm vi thời gian và đơn vị. Ví dụ, “giá trị đơn đã thanh toán” và “số đơn đã tạo” trả lời hai câu hỏi khác nhau. Giữ riêng trạng thái đơn hàng và trạng thái thanh toán.
- Giao diện hiện có tiếng Việt mặc định và tùy chọn tiếng Anh. Giữ đúng thuật ngữ nghiệp vụ, định dạng tiền tệ và ngày giờ trong từng ngôn ngữ.

## Brand Commitments

Admin theo hướng **Modern Enterprise SaaS**, chuyên nghiệp, tinh tế và mang bản sắc CreaTShop. Shopify Admin, Stripe Dashboard và Linear là các sản phẩm tham khảo. Bản sắc cửa hàng thể hiện qua nhận diện CreaTShop và cách trình bày công việc đặc thù như kiểm tra tồn theo màu và cỡ giày.

Tổ chức bố cục theo tác vụ, dùng màu nhất quán và giữ mật độ thông tin vừa đủ để đối chiếu các dòng dữ liệu. Tránh phong cách thiết kế AI đại trà. Hạn chế gradient, glassmorphism, bóng đổ đậm, biểu tượng trang trí và các thẻ nhiều màu.

## Accessibility & Inclusion

Chữ phải dễ đọc, hiển thị đầy đủ dấu tiếng Việt trong tiêu đề, bảng và biểu mẫu. Trên màn hình hẹp, người dùng vẫn cần nhận diện đúng bản ghi và tiếp cận thao tác tương ứng. Các thao tác phải dùng được bằng bàn phím, có dấu hiệu focus rõ, nhãn dễ hiểu và độ tương phản phù hợp. Trạng thái cần có mô tả bằng chữ để người dùng có thể phân biệt khi khó nhận biết màu sắc.

## Evidence on Hand

- `CreaTShop-Client/src/App.jsx` xác định các màn hình Customer và Admin. `CreaTShop-Client/src/pages/Dashboard.jsx` là nơi đối chiếu tên và cách hiển thị các chỉ số hiện có.
- `CreaTShop-Client/src/assets/creat-logo.png` và `creat-logo-dark.png` là tài sản nhận diện hiện có.
- `docs/anh/` lưu ảnh minh họa các luồng mua sắm và bảng điều khiển. Ảnh `dashboard-admin.webp` dùng số liệu mô phỏng theo README của dự án. Khi thiết kế lại, đối chiếu giá trị và trạng thái với dữ liệu ứng dụng.
