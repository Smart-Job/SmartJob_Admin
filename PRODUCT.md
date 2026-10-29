# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Quản trị viên SmartJob, trong bối cảnh **đồ án tốt nghiệp**: một vài tài khoản
admin dùng để demo trước hội đồng, không phải một team vận hành hàng ngày.

Điều này định hình ưu tiên: luồng phải chạy trót lọt từ đầu đến cuối, màn hình
phải nhìn thuyết phục và dễ trình bày trong vài phút. **Không** cần nhật ký
thao tác, không cần phân quyền ở mức vận hành thật, không cần làm việc theo lô
hàng trăm bản ghi.

Lưu ý một điểm dễ hiểu sai: phần phân quyền là **tính năng để trình diễn**,
không phải nhu cầu vận hành của chính người demo. Thiết kế nó để *xem và hiểu
được*, không phải để chịu tải.

Vì vậy phạm vi đã **thu lại**: cổng này chỉ gán vai trò cho người dùng, không
tạo / sửa / xoá vai trò. Vai trò do backend cài sẵn. Backend vẫn có
`POST/PUT/DELETE admin/roles` nhưng FE cố tình không bọc — thấy thiếu màn quản
lý vai trò là chủ ý, không phải việc còn dở.

## Product Purpose

Cổng quản trị của nền tảng tuyển dụng SmartJob. Nó là một trong ba front-end
riêng biệt dùng chung một backend: ứng viên, doanh nghiệp, và quản trị.

Việc của nó là cấp cho quản trị viên những công cụ mà hai bản kia không có:
duyệt xác minh doanh nghiệp, gán vai trò cho người dùng, và quản lý bộ template
CV mà ứng viên chọn khi tạo hồ sơ.

Thành công = demo trọn ba khu đó trước hội đồng mà không vỡ luồng ở bất cứ
bước nào, kể cả khi bấm vào chỗ chưa có dữ liệu.

## Positioning

Phần không thể sao chép là **hệ thống template CV**: quản trị viên soạn bố cục
CV dưới dạng HTML có marker gắn dữ liệu (`data-section-code`, `data-repeat`,
`data-field`), rồi CV của ứng viên được render từ bố cục đó.

Điểm cốt lõi: **quản trị viên không cần biết HTML**. Bộ dựng trực quan sinh ra
HTML kèm marker hợp lệ từ việc tích chọn mục và trường, nên một người không
biết lập trình vẫn tạo được mẫu CV mới. Đây là thứ phân biệt nó với một trang
quản trị CRUD thông thường.

## Operating Context

- **Backend**: `https://api.phhjob.click/api/v1/`, dùng chung cho cả ba app.
- **Tài liệu API**: bộ Bruno collection tại `D:\DoAN\Smart Job API Copy - 1`.
  Đây là nguồn duy nhất, và **đã phát hiện có chỗ cũ hơn API thật** (tài liệu
  nói `PUT /admin/resume-templates/{id}` chỉ sửa tên và mô tả, thực tế nó nhận
  cả `active` và `templateHtml`). Luôn đối chiếu lại trước khi tin.
- **Ba app front-end tách riêng**: `SmartJob_FE` (ứng viên),
  `SmartJob_FE - Company` (doanh nghiệp), `SmartJob_FE_ADMIN` (bản này).
  Chúng chia sẻ quy ước code và bộ nhận diện, không chia sẻ mã nguồn.
- **Triển khai**: Docker nhiều tầng + nginx. `API_BASE_URL` được điền vào
  bundle JS lúc container khởi động, nên một image dùng cho dev / staging /
  production mà không build lại.
- **Đăng nhập**: `auth/admin/login` (cổng riêng, khác `auth/login` của ứng viên
  và `auth/employer/login`). Quyền cần cho template CV là
  `resume_template_manage`.

## Capabilities and Constraints

**Đã làm xong**

- Đăng nhập và đăng ký quản trị.
- Quản lý template CV: danh sách dạng lưới tờ giấy dùng `thumbnailUrl` do
  backend trả; tạo mới bằng bộ dựng trực quan hoặc gõ HTML; màn chi tiết kiêm
  sửa (tự gọi `GET /{id}` để lấy `templateHtml`); bật/tắt ngay trên ô.
- Duyệt xác minh doanh nghiệp: hàng đợi lọc theo trạng thái, mở giấy phép kinh
  doanh, duyệt / từ chối qua một bước hỏi lại; từ chối bắt buộc nhập lý do.
  Thêm màn bộ hồ sơ `/company-verification/:id` — một request lấy cả thông tin
  công ty, yêu cầu, và lịch sử xử lý.
- Hồ sơ doanh nghiệp: danh sách lọc theo trạng thái xác minh và loại hình; màn
  chi tiết gộp `overview` (số tin, số đơn, bóc theo trạng thái) với lịch sử xác
  minh, và là đường **thu hồi xác minh** đã cấp (`PATCH verification-status`,
  ghi chú bắt buộc).
- Kiểm duyệt tin: hàng đợi lọc theo 5 trạng thái kiểm duyệt; màn đọc tin đầy đủ
  rồi duyệt / từ chối / ẩn / gỡ ẩn, kèm lịch sử kiểm duyệt. Mỗi trạng thái chỉ
  mở đúng bộ hành động hợp lệ.
- Gán vai trò cho người dùng: tìm và lọc người dùng, mở ra rồi tích / bỏ tích
  vai trò. Vai trò lấy từ `GET /admin/roles`, **chỉ đọc**.
- Khung ứng dụng: menu cột dọc thu gọn được, `authGuard`, song ngữ, toast dùng
  chung, bộ từ vựng bề mặt `.work` trong `src/styles/_work.scss`.

**Cố tình KHÔNG bọc, dù backend có**

- `PATCH /admin/companies/{companyId}` — sửa toàn bộ hồ sơ công ty. Đòi 11
  trường bắt buộc gồm địa chỉ, ngành nghề, lĩnh vực hoạt động, tức là phải kéo
  thêm các API lookup và dựng lại nguyên form hồ sơ của cổng doanh nghiệp. Việc
  của quản trị là *xét* hồ sơ, không phải gõ lại hồ sơ.
- `GET /admin/company-verification-requests/{requestId}/histories` — thừa, vì
  `GET /{requestId}` đã trả kèm `histories` trong cùng một request.

**ĐANG CHẶN: mọi lệnh ghi của quản trị trả 403**

Kiểm chứng ngày 29/10/2026 bằng tài khoản `admin@smartjob.com`. Cả 7 endpoint
ghi — duyệt / từ chối hồ sơ xác minh, `PATCH verification-status`, và duyệt /
từ chối / ẩn / gỡ ẩn tin — đều trả:

```
403  Admin mutations require APP_ADMIN_SUPER_ROLE_ID to identify a reviewed,
     non-default role with recovery permissions and an available Admin holder
```

Đây là **cấu hình backend**, không phải lỗi FE: body gửi đi được backend nhận
và chạy Bean Validation trước guard này (gửi `reason: ""` thì trả đúng
`400 must not be blank`). Không có dòng dữ liệu nào bị đổi.

Soát dữ liệu thật thì vai trò `id=1 "Super Admin"` thoả mọi tiêu chí nhìn thấy
được: `defaultRole=false`, có đủ nhóm quyền vai trò và người dùng, và người
giữ là `user 1 admin@smartjob.com` đang `active`. Ba quyền nó chưa có đều thuộc
nhóm thanh toán (`payment_admin_*`), không liên quan tới "recovery". Vậy khả
năng cao chỉ cần đặt biến môi trường `APP_ADMIN_SUPER_ROLE_ID=1` cho backend.
Tiêu chí "reviewed" không kiểm được vì API không trả cờ đó.

Chừng nào guard còn chặn thì bốn khu duyệt / kiểm duyệt **chỉ xem được, không
quyết được** — demo phải lưu ý điều này.

**Ràng buộc kỹ thuật**

- Angular 17, toàn bộ là standalone component, không NgModule.
- Service là class thường, dùng qua `new XService(this.http)` — quy ước kế thừa
  từ bộ khung cũ, giữ nguyên cho nhất quán với hai app kia.
- Mọi response theo `ResponseBackend { data, statusCode, message, success }`.
- **HAI vỏ phân trang khác nhau.** Hầu hết endpoint admin trả `PagedItems`
  (`items` / `totalItems` / `page`), nhưng `POST /admin/posts/search` trả vỏ
  Page của Spring (`content` / `totalElements` / `number`). Đọc sai tên trường
  thì bảng rỗng mà **không có lỗi nào báo**. Dùng `readPagedItems()` /
  `readSpringPage()` trong `Models/response.ts` thay vì bóc tay.
- **Swagger không phải nguồn sự thật cuối cùng.** Ba chỗ `/v3/api-docs` khai
  sai, phát hiện bằng cách gọi thật ngày 29/10/2026:
  - `GET /admin/company-verification-requests/{id}` trả `verificationRequest`,
    Swagger khai là `request`. Đọc theo Swagger thì màn chi tiết trắng trơn mà
    không báo lỗi.
  - `GET /admin/posts/{id}` **không** trả `companyId` (chỉ hàng đợi mới có);
    lấy id doanh nghiệp qua `company.id`.
  - Ở `GET /admin/companies`, các trường `name` / `taxCode` / `companyType` /
    địa chỉ **đều có thể null** — 4/7 dòng thật rỗng cả ba, là tài khoản đã
    đăng ký nhưng chưa điền hồ sơ. Swagger khai `string`. Nối null vào khoá
    dịch là in ra chuỗi `co.type.null` ngay trên màn hình.

  Thêm model nào cũng nên đối chiếu lại bằng lệnh gọi thật, đừng tin mỗi spec.
- `postsByStatus` dùng mã `DRAFT|ACTIVE|CLOSED|EXPIRED`;
  `applicationsByStatus` dùng `APPLIED|REVIEWING|INTERVIEW|OFFER|HIRED|REJECTED|WITHDRAWN`.
  Cả hai được spec khai là `object` không kèm khoá; hai bộ mã trên lấy từ dữ
  liệu thật, nên `label()` trong `company-detail` vẫn giữ đường lùi về mã thô.
- **Hằng số phải nằm ở `app.constants.ts`, không được đặt trong
  `app.config.ts`.** Đặt sai sẽ tạo chu trình import `app.config → app.routes →
  component → service → app.config` và sinh lỗi runtime khó lần
  `Cannot read properties of undefined (reading 'ɵcmp')`. Dockerfile cũng vá
  `API_URL` ở file này.
- Mọi route nạp lười bằng `loadComponent`; route cụ thể phải khai trước route
  có tham số (`create` trước `:id`).
- Budget CSS mỗi component: cảnh báo 10kb, lỗi 12kb.

**Chưa quyết — đừng tự ý giả định**

- `PUT /admin/resume-templates/{id}` kèm `templateHtml` tạo revision **mới**
  hay **ghi đè** revision hiện tại? Nếu ghi đè thì CV ứng viên đã tạo sẽ đổi
  hình theo. Vẫn chưa kiểm được: guard `APP_ADMIN_SUPER_ROLE_ID` ở trên chặn
  mọi lệnh ghi của quản trị.
- Khoá lạc quan dùng số int64 rất lớn (`version` thật khoảng `2.3e15`,
  `contentRevision` khoảng `4.5e15`). Còn dưới `Number.MAX_SAFE_INTEGER`
  (`9.007e15`) nên JSON của JS đọc chính xác, nhưng chỉ còn khoảng 2 lần dư
  địa. Nếu backend cấp số lớn hơn thì sẽ mất chính xác lặng lẽ và mọi lệnh ghi
  trả 409 không rõ nguyên nhân.
- `authGuard` hiện chỉ xét đã đăng nhập, **chưa xét role hay permission**. Các
  màn tự xử lý 403 bằng thông báo riêng, nhưng người không có quyền vẫn mở được
  trang rồi mới thấy lỗi.
- Gán / bỏ vai trò cho người dùng **không nguyên tử**: API chỉ có "gán thêm" và
  "bỏ một", không có "đặt lại cả danh sách". Màn hình gọi tuần tự rồi đọc lại
  từ server; nếu hỏng giữa đường thì một phần thay đổi đã vào.

**Đã chốt nhờ Swagger thật** (`https://api.phhjob.click/v3/api-docs`, không
dùng Bruno collection cho những điểm này — nó cũ hơn API)

- `GET /admin/resume-templates/{id}` **có tồn tại**, trả `templateHtml` kèm
  `version`. Màn chi tiết gọi nó.
- `search` **không** trả `templateHtml`, chỉ có `thumbnailUrl`. Nên lưới danh
  sách dùng ảnh thumbnail, không render iframe.
- `POST /{id}/revisions` **không còn** trong spec; đã bỏ khỏi service.
- `descriptionEn` **được** endpoint Create nhận.
- `expectedVersion` + `version` là khoá lạc quan trên template và yêu cầu xác
  minh; cả hai màn đều xử lý 409.

## Brand Commitments

Bốn ràng buộc dưới đây người dùng đã xác nhận là chủ ý, không phải tình cờ:

- **Song ngữ Việt / Anh.** Mọi chuỗi phải có đủ ở cả `vi.json` và `en.json`;
  đổi ngôn ngữ có hiệu lực ngay, không tải lại trang.
- **`API_BASE_URL` đổi được lúc chạy.** Một image Docker cho mọi môi trường.
- **Logo SmartJob và linh vật robot Jobi** (`src/assets/logo/`,
  `src/assets/mascot/`) là nhận diện đã chốt, dùng chung với hai app kia.
- **Ba app tách riêng**, không gộp thành một.

Thêm một quy ước đã áp dụng trong code: mỗi cổng có một màu riêng để nhìn vào
là biết đang ở đâu — ứng viên xanh chuối, doanh nghiệp xanh dương, **quản trị
đỏ `#D02020`**.

## Evidence on Hand

- **Có**: backend thật đang chạy; **tài khoản admin để gọi API thật**
  (`admin@smartjob.com`, vai trò `Super Admin`, 32/35 quyền); Swagger thật ở
  `https://api.phhjob.click/v3/api-docs`; dữ liệu CV mẫu trong
  `Models/resumeTemplate.ts` (`createSampleResume`) khớp đúng shape body
  `PUT /resumes/{id}`, dùng cho mọi bản xem trước.
- **Đã đối chiếu bằng lệnh gọi thật** (29/10/2026): 17 interface trong `Models/`
  khớp từng tên trường với phản hồi thật của API. Ba chỗ Swagger khai sai đã
  ghi ở mục "Ràng buộc kỹ thuật". Bộ Bruno collection thì **cũ hơn API**, chỉ
  dùng để tham khảo, không dùng làm căn cứ.
- **Không có, và không được bịa**: số liệu thật ngoài những gì API trả,
  testimonial, ảnh thumbnail cho template. Mọi con số trên bản xem trước CV đều
  là dữ liệu mẫu và được ghi chú rõ trong code là như vậy.

## Product Principles

1. **Demo phải chạy trót lọt.** Mọi màn cần trạng thái rỗng, đang tải và lỗi
   đọc được bằng tiếng người — hội đồng sẽ bấm vào chỗ chưa có dữ liệu.
2. **Quản trị viên không cần biết HTML.** Công cụ nào đòi gõ mã thì phải có một
   đường trực quan tương đương, và tab mã chỉ là lối thoát cho người biết dùng.
3. **Backend chỉ lưu, FE phải tự soát.** Backend nhận mọi chuỗi `templateHtml`
   mà không kiểm tra gì, nên toàn bộ quy ước `data-*` và việc bắt lỗi chính tả
   marker là trách nhiệm của FE. Marker sai thì lưu vẫn thành công nhưng render
   ra ô trống, không có lỗi nào báo.
4. **Không gửi dữ liệu mình không đọc được.** Trường nào FE không nhận được từ
   API thì **bỏ khỏi body**, không gửi rỗng hay null — gửi rỗng trong một
   request cập nhật toàn phần là xoá mất dữ liệu thật.
5. **Ba app tách riêng nhưng cùng một nhận diện.** Chia sẻ quy ước và tài sản
   thương hiệu, không chia sẻ mã nguồn.
