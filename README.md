# Wordroom

Wordroom là web học từ vựng Anh–Việt cá nhân. Bạn có thể tạo bộ thẻ, luyện cả bộ, ôn các thẻ đến hạn và bật nhắc ôn qua email.

## Chạy trên máy

```bash
npm ci
npm run dev
```

Mở [localhost:3000](http://localhost:3000). Khi chưa cấu hình Supabase, Wordroom mở bản mẫu và lưu thay đổi trong trình duyệt. Khi đã cấu hình, có thể mở riêng bản mẫu bằng `/?demo=1`.

## Nhập bộ thẻ từ tệp

Trong **Tổng quan** hoặc **Bộ thẻ của tôi**, chọn **Nhập từ tệp**. Wordroom đọc tệp UTF-8 dạng CSV, TSV hoặc TXT. Dùng cột tiếng Anh, nghĩa tiếng Việt và câu ví dụ tùy chọn. Có thể nhập danh sách chỉ có từ tiếng Anh rồi điền nghĩa trong phần xem trước.

```csv
english,vietnamese,example
hello,xin chào,"Hello, everyone!"
practice,luyện tập,I practice every day.
```

Tệp TSV dùng tab giữa các cột. Tệp TXT có thể dùng mỗi dòng một từ hoặc dạng `hello - xin chào`. Xem trước, sửa hoặc bỏ các dòng cần thiết rồi chọn **Tạo bộ thẻ từ tệp**. Thẻ mới có thể ôn ngay. Mỗi lần nhập tối đa 500 thẻ và 1 MB.

## Tài khoản và đồng bộ

1. Dùng một dự án Supabase dành cho Wordroom. Liên kết CLI với dự án qua `npx supabase link --project-ref <project-ref>`, rồi chạy `npx supabase db push`.
2. Trong Authentication, tắt **Allow new users to sign up**. Tạo tài khoản học trong **Authentication → Users** bằng email và mật khẩu, và xác nhận địa chỉ đó. Nếu dùng địa chỉ gửi thử của Resend, email chủ tài khoản Wordroom phải trùng email tài khoản Resend.
3. Sao chép `.env.example` thành `.env.local`, điền URL dự án và khóa **publishable**. Trên Vercel, nhập repo GitHub bằng preset Next.js và thêm hai biến tương ứng trước khi triển khai.

## Kích hoạt email

1. Tạo khóa chỉ có quyền gửi trong Resend. Trong **Supabase → Edge Functions → Secrets**, lưu các giá trị dưới đây.

   | Biến | Giá trị |
   | --- | --- |
   | `RESEND_API_KEY` | Khóa gửi của Resend |
   | `RESEND_TEST_RECIPIENT` | Email chủ tài khoản Resend khi dùng địa chỉ gửi thử |
   | `WORDROOM_APP_URL` | URL HTTPS của Wordroom trên Vercel |
   | `REMINDER_CRON_SECRET` | Chuỗi ngẫu nhiên riêng cho tác vụ cron, ví dụ tạo bằng `openssl rand -hex 32` |
   | `REMINDER_FROM` | Tùy chọn. Mặc định là `Wordroom <onboarding@resend.dev>`. Có thể dùng địa chỉ thuộc tên miền đã xác minh trên Resend. |

2. Chạy `npx supabase functions deploy send-reminders --project-ref <project-ref> --use-api`. Trong Vault của cùng dự án, lưu URL HTTPS của function `send-reminders` thành `reminders_function_url` và cùng giá trị `REMINDER_CRON_SECRET` thành `reminders_cron_secret`. Function kiểm tra secret riêng trong header `x-reminder-secret`.
3. Chạy [schedule.sql](supabase/schedule.sql) trong SQL Editor của dự án Wordroom. Lịch chạy mỗi 5 phút. Chỉ bật lịch trên dự án dùng để gửi email thật.
4. Tạo một thẻ mới, vào **Cài đặt**, bật nhắc ôn và đặt giờ trong vài phút tới theo giờ Việt Nam. Đóng web và kiểm tra hộp thư. Có thể đối chiếu `public.reminder_deliveries` với nhật ký Edge Function và Resend. Trạng thái `sent` trong cơ sở dữ liệu cho biết Resend đã nhận yêu cầu gửi.

Đăng nhập bằng email và mật khẩu do chủ dự án tạo. Nếu quên mật khẩu, đặt lại qua quản trị Supabase. Dữ liệu học được bảo vệ bằng chính sách theo tài khoản.

## Kiểm tra trước khi triển khai

```bash
npm test
npm run build
```

Bộ kiểm thử chạy SQL thực trên PostgreSQL nhúng, kiểm tra quyền truy cập, bậc ôn, chấm lặp, điều kiện gửi, chống trùng và xử lý phản hồi Resend. Kiểm tra gửi thật cần một khóa Resend và hộp thư tài khoản tương ứng.
