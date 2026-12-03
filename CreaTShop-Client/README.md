# CreaTShop Client

Giao diện dùng React 18, Vite 7, React Router, Redux Toolkit, Axios và Tailwind CSS. Biểu mẫu dùng Formik và Yup.

## Chạy frontend để phát triển

Cần Node.js 22.12 trở lên và một backend đang chạy. Xem [cách khởi động backend](../CreaTShop-server/README.md#3-cài-đặt-và-chạy-dự-án-local). Để chạy toàn bộ hệ thống với dữ liệu mẫu, dùng [Docker demo](../README.md#cài-đặt-và-chạy-demo).

Từ thư mục gốc của repo, chạy trong PowerShell.

```powershell
cd CreaTShop-Client
if (!(Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
npm ci
npm run dev -- --strictPort
```

Mở `http://localhost:5173`. File `.env.example` đặt `VITE_API_URL` thành `http://localhost:8080/api/v1`. Nếu backend chạy ở địa chỉ khác, cập nhật URL trong `.env`, gồm cả tiền tố `/api/v1`, rồi khởi động lại Vite.

Nếu thử Google/Facebook với frontend chạy khác địa chỉ mặc định, đặt `FRONTEND_URL` của backend đúng địa chỉ mở trong trình duyệt, gồm giao thức và cổng. [Cấu hình đăng nhập xã hội](../docs/SOCIAL_LOGIN.md)

## Kiểm thử và build

```powershell
node --test tests/*.test.mjs
npm run lint
npm run build
```
