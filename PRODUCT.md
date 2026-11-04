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

**Khu phân quyền đã bị bỏ hẳn.** Trước đây cổng này có màn gán vai trò cho
người dùng; lần deploy 29/10/2026 backend xoá luôn ba endpoint nó cần
(`GET /admin/roles`, `POST /admin/users/{id}/roles`,
`DELETE /admin/users/{id}/roles/{roleId}` — kiểm bằng lệnh gọi thật, cả ba trả
404) và không có cái thay thế. Màn đó đã bỏ theo. Thấy cổng không có chỗ nào
phân quyền là **đúng hiện trạng**, không phải việc còn dở.

Phần người dùng còn lại là **quản lý tài khoản**: tra cứu, xem hoạt động, và
khoá / mở tài khoản — đúng năm endpoint backend còn giữ.

## Product Purpose

Cổng quản trị của nền tảng tuyển dụng SmartJob. Nó là một trong ba front-end
riêng biệt dùng chung một backend: ứng viên, doanh nghiệp, và quản trị.

Việc của nó là cấp cho quản trị viên những công cụ mà hai bản kia không có:
duyệt xác minh doanh nghiệp, tra cứu và ẩn tin tuyển dụng, quản lý tài khoản
người dùng, và quản lý bộ template CV mà ứng viên chọn khi tạo hồ sơ.

Thành công = demo trọn ba khu đó trước hội đồng mà không vỡ luồng ở bất cứ
bước nào, kể cả khi bấm vào chỗ chưa có dữ liệu.

## Positioning

Phần không thể sao chép là **hệ thống template CV**: quản trị viên soạn bố cục
CV dưới dạng HTML có marker gắn dữ liệu (`data-section-code`, `data-repeat`,
`data-field`), rồi CV của ứng viên được render từ bố cục đó.

Điểm cốt lõi: **quản trị viên không cần biết HTML**. Bộ dựng kéo thả sinh ra
HTML kèm marker hợp lệ, nên một người không biết lập trình vẫn tạo được mẫu CV
mới. Đây là thứ phân biệt nó với một trang quản trị CRUD thông thường.

Bộ dựng làm việc bằng **vùng**, và các vùng xếp thành một **bản đồ thu nhỏ của
tờ giấy**: dải trên vắt ngang, hai cột đứng đúng bên và rộng đúng tỉ lệ sẽ in
(xem `sheetColumns`). Kéo thẻ mục vào vùng nào thì nó in ra chỗ ấy, nên nhìn
một cái là biết tờ CV ra sao, không phải đọc tên vùng rồi tự hình dung. "Kho
mục" nằm **ngoài** tờ giấy, dưới bản đồ: những mục trong đó không in ra, để lẫn
vào bản đồ là chỉ sai chỗ chúng sẽ hiện.

Bấm tên một mục thì bảng chỉnh mở ra **dưới bản đồ**, không mở trong ô: cột phụ
chỉ rộng chừng 200px, nhét cả hàng thẻ trường vào đó là mỗi thẻ còn một chữ. Ở
bảng ấy, trường cũng là thẻ kéo được: kéo từ hàng dưới lên là thêm trường, kéo
xuống là bỏ, đổi chỗ là đổi thứ tự in. Nhờ vậy việc *chọn thành phần* và việc
*sắp xếp* là cùng một động tác, không còn một cột ô tích kèm hai mũi tên lên
xuống. Số cột, bên của cột phụ, bề rộng, bộ chữ, cỡ chữ và kiểu tiêu đề chọn ở
khối "khung tờ giấy" phía trên.

**Kéo thả không phải đường duy nhất**: CDK không kéo được bằng bàn phím, nên mỗi
tay cầm nhận mũi tên lên/xuống để đổi thứ tự và `Alt` + mũi tên ngang để đổi
vùng, còn mỗi thẻ có nút tắt/bật riêng.

**HTML dán vào không bao giờ bị ghi đè âm thầm.** Bộ dựng phân biệt ba nguồn
HTML (`htmlSource` trong component):

- `builder` — do bộ dựng sinh, hoặc đọc được cấu hình nhúng trong comment.
- `imported` — HTML không khớp cấu hình nhúng, nhưng `importLayoutFromHtml`
  đọc được các mục ra từ chính marker trong đó (thứ tự, vùng, tiêu đề, trường,
  số cột lấy từ cây thẻ; màu, bộ chữ, cỡ chữ, kiểu tiêu đề moi từ khối
  `<style>`). Mẫu cũ viết tay từ trước khi có bộ dựng cũng vào đường này, nên
  mở lên là xếp lại trực quan được ngay.

**Vùng chia theo THẺ CHA của các mục, không theo tên lớp.** `.cv-main` và
`.cv-side` là tên của bộ dựng; HTML tự viết đặt tên gì cũng được — `<main>`,
`<aside class="side">`, một lưới `.body`. Dò theo tên lớp thì gặp HTML lạ là
dồn hết về một vùng, rồi lúc xếp lại cắm mục thẳng vào thẻ trang và phá tan
thẻ bọc của họ. `zonePlan()` nhóm các mục theo thẻ cha: nhóm đông mục nhất là
cột chính (thẻ tự nhận mình là lề — thẻ `aside`, hay lớp mang chữ "side" —
phải đông hơn hẳn mới được làm cột chính), nhóm nào BỌC nó là dải trên, nhóm
còn lại là cột phụ. Vùng nào HTML không có thẻ bọc thật thì màn hình KHÔNG vẽ
ô để thả (`zonesInHtml`): mời thả vào chỗ không tồn tại là mục lặng lẽ rơi về
cột chính.
- `foreign` — không đọc được mục nào. Bộ dựng bị **khoá**: màn hình hiện khối
  hỏi (giữ HTML / bỏ HTML) và ẩn toàn bộ UI kéo thả.

Lý do có trạng thái `foreign`: `regenerate()` sinh lại `templateHtml`, nên nếu
để UI kéo thả sống trên một bản dán không đọc được thì cú kéo đầu tiên xoá sạch
nó mà không báo gì. Bỏ HTML vẫn giữ nguyên văn ở `discardedHtml` để hoàn tác.

**Cây thẻ là bản mới nhất, comment cấu hình chỉ là lối tắt.** Comment chỉ được
dùng khi nó dựng ra ĐÚNG chuỗi HTML đang có (`templateHtml === buildTemplateHtml(parsed)`).
HTML chép từ mẫu khác mang theo comment của mẫu ấy; tin vào comment là cú kéo
đầu tiên sinh lại HTML của mẫu kia. Lệch một chữ thì đi đường `imported`, nơi
cấu hình nhúng chỉ còn làm nền cho những thứ không đọc được từ cây thẻ.

**`regenerate()` có HAI đường, chọn sai là mất bài của admin:**

- `builder` → `buildTemplateHtml(layout)`, sinh lại toàn bộ như cũ.
- `imported` → `rearrangeHtml(baseHtml, layout)`: chỉ DI CHUYỂN và XOÁ thẻ mục
  ngay trên bản gốc. CSS riêng, thẻ bọc và chữ viết tay giữ nguyên từng ký tự.
  Luôn xếp từ `baseHtml` chứ không xếp chồng lên kết quả lần trước — mục ẩn bị
  xoá hẳn khỏi cây thẻ, xếp chồng thì bật lại không còn gì để bật. Cùng cách
  `Services/resumeArrange.ts` bên app ứng viên làm.

Đổi lại, ở chế độ xếp lại thì **khung tờ giấy và bảng chỉnh trường bị ẩn**: mọi
nút ở đó đều đòi sinh lại HTML. Muốn chúng thì admin phải tự bấm "sinh lại bằng
bộ dựng", và đó là lúc — chỉ lúc đó — CSS riêng bị thay. Không bao giờ tự ý làm
thay họ.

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
  Thêm màn bộ hồ sơ `/company-verification/:id` — `GET /{requestId}` cho thông
  tin công ty và yêu cầu, `GET /{requestId}/histories` cho lịch sử xử lý. Bản
  trước gộp cả ba vào một request; deploy 29/10/2026 bỏ `histories` khỏi bộ hồ
  sơ nên giờ phải gọi hai lần.
- Hồ sơ doanh nghiệp: danh sách lọc theo trạng thái xác minh và loại hình; màn
  chi tiết gộp `overview` (số tin, số đơn, bóc theo trạng thái) với lịch sử xác
  minh, và là đường **thu hồi xác minh** đã cấp (`PATCH verification-status`,
  ghi chú bắt buộc).
- Tin tuyển dụng: **một** màn danh sách `/posts` dựng trên
  `POST /admin/posts/search` — lọc theo từ khoá, vòng đời tin, trạng thái kiểm
  duyệt, cờ giữ hiển thị; mỗi dòng mang đủ nội dung nên hiện được tên công ty
  với nơi làm việc. Ẩn / gỡ ẩn làm ngay trong hàng qua một bước hỏi lại, và màn
  chi tiết `/posts/:id` cũng có hai việc đó sau khi đọc hết tin, kèm lịch sử
  kiểm duyệt. `?companyId=` và `?employerId=` là đường vào từ hồ sơ doanh nghiệp
  và hồ sơ tài khoản: con số tin ở hai màn đó bấm được.
- Quản lý tài khoản người dùng: danh sách lọc theo loại tài khoản, theo
  `active` và theo `emailVerified`; màn hồ sơ `/users/:id` gộp chi tiết, tổng
  quan hoạt động (chỉ gọi cho tài khoản doanh nghiệp vì endpoint không nói gì
  về hai loại kia), lịch sử khoá/mở có phân trang, và việc khoá / mở tài khoản
  qua một bước hỏi lại kèm chọn lý do trong bảy mã backend nhận.
- Bán gói (ghép 31/10/2026, **CHƯA chạy được — xem mục chặn bên dưới**): bảy
  màn bọc đủ 16 endpoint `admin/subscriptions/*` và `admin/payments/*`.
  `/plans` (gói + kỳ mua, sửa kỳ mua tại hàng), `/plans/create` và `/plans/:id`
  (biểu mẫu gói), `/subscriptions` (đăng ký gói, lọc theo hạn sắp hết),
  `/subscriptions/companies/:companyId` (gói đang dùng, hạn mức, lịch sử, và
  tặng / gia hạn gói), `/payment-orders` và `/payment-orders/:code` (đơn thanh
  toán, nhật ký cổng thanh toán, hỏi lại VNPay), `/call-billings` (phút gọi,
  quyết toán tay), `/revenue` (doanh thu và đối soát trên cùng một màn).
- Khung ứng dụng: menu cột dọc thu gọn được, `authGuard`, song ngữ, toast dùng
  chung, bộ từ vựng bề mặt `.work` trong `src/styles/_work.scss`.

**Cố tình KHÔNG bọc, dù backend có**

- `PATCH /admin/companies/{companyId}` — sửa toàn bộ hồ sơ công ty. Đòi 11
  trường bắt buộc gồm địa chỉ, ngành nghề, lĩnh vực hoạt động, tức là phải kéo
  thêm các API lookup và dựng lại nguyên form hồ sơ của cổng doanh nghiệp. Việc
  của quản trị là *xét* hồ sơ, không phải gõ lại hồ sơ.
- `GET /admin/audit-logs?targetType=USER&targetId={id}` — nhật ký thao tác đầy
  đủ, backend tự chỉ đường tới nó trong `relatedResources` của tổng quan người
  dùng. Không bọc: phần cần cho việc duyệt đã có ở `status-histories`, còn nhật
  ký thao tác thì chính phần Users ở trên ghi là không cần.
- `POST /admin/posts/{id}/approve` và `POST /admin/posts/{id}/reject` — **bỏ
  khỏi phạm vi 30/10/2026**. Cổng này không còn xét nội dung tin; nó chỉ ẩn tin
  đã duyệt và gỡ tin đang ẩn.
- `GET /admin/posts/moderation-queue` — cùng ngày, cùng lúc bỏ màn hàng đợi.
  `POST /admin/posts/search` lọc được theo `moderationStatus` nên làm được đúng
  việc của hàng đợi, mà còn lọc thêm theo vòng đời tin, doanh nghiệp, tài khoản
  người đăng, và trả về dòng đầy đủ thay vì `companyId` trơ.

**HỆ QUẢ ĐÃ BIẾT của việc bỏ duyệt / từ chối**

`allowedActions()` chỉ mở `hide` cho tin **đã duyệt** và `restore` cho tin
**đang ẩn**. Không có đường nào trong cổng này đưa một tin tới trạng thái đã
duyệt nữa, nên chừng nào chưa có tin nào ở hai trạng thái đó thì **không tin nào
có hành động**.

Đo trên dữ liệu thật ngày 30/10/2026: 28 tin, trong đó 27 PENDING và 1
NOT_SUBMITTED — tức **0/28 hàng hiện nút Ẩn hoặc Gỡ ẩn**. Khu tin hiện là khu
chỉ đọc. Đây là hệ quả trực tiếp của quyết định bỏ hai endpoint kia, không phải
lỗi; nếu muốn ẩn tin thì phải có nơi khác (backend hoặc cổng khác) duyệt tin
trước.

Con số dẫn đầu trang tổng quan vì vậy **chỉ còn đếm hồ sơ chờ xác minh**. Trước
đây nó cộng thêm số tin chờ kiểm duyệt; giữ vậy là hứa một việc cổng này không
làm được nữa. Số tin chờ vẫn hiện nguyên trong khối Tin tuyển dụng, dưới dạng
số liệu chứ không phải việc tồn.

**ĐANG CHẶN: mọi lệnh ghi của quản trị trả 403**

Kiểm chứng ngày 29/10/2026, kiểm lại 30/10/2026, bằng tài khoản
`admin@smartjob.com`. Cả 6 endpoint ghi mà cổng này còn bọc — duyệt / từ chối hồ
sơ xác minh, `PATCH verification-status`, ẩn / gỡ ẩn tin, và
`PATCH /admin/users/{userId}/status` — đều trả:

```
403  Admin mutations require APP_ADMIN_SUPER_ROLE_ID to identify a reviewed,
     non-default role with recovery permissions and an available Admin holder
```

Đây là **cấu hình backend**, không phải lỗi FE: body gửi đi được backend nhận
và chạy Bean Validation trước guard này (gửi `reason: ""` thì trả đúng
`400 must not be blank`). Với `PATCH users/{userId}/status` còn kiểm thêm một
lớp: gửi `expectedVersion: 1` sai có ý mà vẫn ra 403 chứ không ra 409, tức là
guard chặn trước cả khoá lạc quan. Không có dòng dữ liệu nào bị đổi.

Soát dữ liệu thật thì vai trò `id=1 "Super Admin"` thoả mọi tiêu chí nhìn thấy
được: `defaultRole=false`, có đủ nhóm quyền vai trò và người dùng, và người
giữ là `user 1 admin@smartjob.com` đang `active`. Ba quyền nó chưa có đều thuộc
nhóm thanh toán (`payment_admin_*`), không liên quan tới "recovery". Vậy khả
năng cao chỉ cần đặt biến môi trường `APP_ADMIN_SUPER_ROLE_ID=1` cho backend.
Tiêu chí "reviewed" không kiểm được vì API không trả cờ đó.

Chừng nào guard còn chặn thì mọi khu có lệnh ghi — xác minh doanh nghiệp, hồ sơ
doanh nghiệp, tin tuyển dụng, tài khoản người dùng — **chỉ xem được, không quyết
được**. Demo phải lưu ý điều này.

**ĐANG CHẶN, KIỂU KHÁC: khu bán gói thiếu quyền, chặn cả lệnh ĐỌC**

Kiểm 31/10/2026. Cả 16 endpoint bán gói đòi quyền `payment_admin_read` (spec
ghi trong phần mô tả từng endpoint). Tài khoản `admin@smartjob.com` có 34 quyền,
**không quyền nào thuộc nhóm thanh toán**, nên 11 lệnh đọc trả:

```
403  Bạn không có quyền thực hiện thao tác này
```

Khác hẳn guard `APP_ADMIN_SUPER_ROLE_ID` ở trên: guard đó chỉ chặn lệnh ghi,
còn đây chặn cả đọc — nên **chưa soát được hình dữ liệu nào** của khu này bằng
lệnh gọi thật. Mọi model trong `Models/subscription.ts` và `Models/payment.ts`
lấy từ spec và mang nhãn CHƯA KIỂM CHỨNG. Cách gỡ: cấp `payment_admin_read`
(và có lẽ một quyền ghi tương ứng) cho vai trò của tài khoản quản trị ở backend.
Khi có quyền, việc đầu tiên là đối chiếu từng trường — dự án này đã ba lần bắt
spec khai sai.

Cả bảy màn bắt 403 qua `Services/payApiError.ts` và nói thẳng **thiếu quyền
gì**, thay vì câu chung "không có quyền" của backend.

**Ba luật thật đo được dù bị 403** — năm lệnh ghi chạy validate TRƯỚC khi kiểm
quyền, nên gửi body sai có ý vẫn nhận lại nguyên văn luật (chỉ gửi body chắc
chắn sai, để không lệnh nào lọt qua validate):

- Giá gói: **0 hoặc từ 10.000đ/tháng trở lên**. Gói miễn phí **luôn 0đ và luôn
  bật**. Mã gói không đổi được. Nguyên văn: "mã gói không đổi được; gói trả phí
  tối thiểu 10.000đ/tháng; gói Miễn phí luôn 0đ và luôn bật".
- Lý do tặng / gia hạn gói: **ít nhất 10 ký tự** — spec chỉ ghi "bắt buộc".
- Lệnh tặng gói có lý do đủ dài thì đi tới 403, tức lệnh ghi **có** bị kiểm
  quyền, chỉ là kiểm sau validate.

Cả ba đã đưa vào biểu mẫu (`MIN_PAID_PRICE`, `GRANT_REASON_MIN`, khoá ô giá và
ô bật/tắt của gói miễn phí), để người dùng không phải nhận một lượt 400.

Hai điều spec ghi và đáng giữ: **suất để trống là KHÔNG GIỚI HẠN** ("Empty quota
= unlimited"), nên 0 và null nghĩa ngược nhau — service gửi null, màn hình hiện
chữ "Không giới hạn", thanh hạn mức không vẽ khi không có mẫu số. Và **sửa gói
không đổi đăng ký đang chạy** ("Running subscriptions keep their snapshot") —
biểu mẫu sửa nói điều này ngay đầu trang.

Không có `GET /admin/subscriptions/plans/{id}`: biểu mẫu sửa phải tải cả danh
sách rồi tìm theo id.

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
- **Tham số lạ bị bỏ qua lặng lẽ, không trả 400.** `GET /admin/users?status=...`
  trả về nguyên 56 dòng với mọi giá trị, kể cả `status=KHONG_TON_TAI`: endpoint
  không có tham số đó. Bộ lọc duy nhất chạy thật là `active` và `emailVerified`
  (18/38 và 13/43 trên 56 dòng). Một bộ lọc hỏng theo kiểu này nhìn như đang
  chạy — nó vẫn trả dữ liệu, chỉ là không lọc. Thêm bộ lọc nào cũng phải **đếm
  lại tổng** để biết nó có tác dụng.
- `GET /admin/users/{userId}/status-histories` **có phân trang** (`PagedItems`),
  còn `GET /admin/company-verification-requests/{id}/histories` trả **mảng
  phẳng**. Hai chỗ lịch sử, hai vỏ khác nhau, đừng chép qua.
- Hai kiểu "tham số sai" khác nhau, đừng suy từ chỗ này sang chỗ kia. Trong
  body của `POST /admin/posts/search`: giá trị enum lạ trả **400 "Body request
  không hợp lệ"** (nên bộ lọc rỗng phải BỎ KHỎI body, không gửi `''`), còn
  **khoá lạ thì bị bỏ qua lặng lẽ**. Ở query param của `GET /admin/users` thì
  ngay cả tham số lạ cũng bị bỏ qua lặng lẽ.
- `POST /admin/posts/search` **không sắp xếp được**: gửi `sortBy` /
  `sortDirection` thì backend bỏ qua — asc, desc và một tên cột bịa đều trả về
  đúng cùng một thứ tự, và thứ tự đó cũng không theo `createdAt`. Màn hình
  không được hứa "mới nhất trước". `size` còn bị chặn ở 100: gửi 200 thì
  response trả về `size: 100`.
- `POST /admin/posts/search` cũng **không trả `companyId` phẳng** (kiểm trên cả
  28 dòng) — giống `GET /admin/posts/{id}`, chỉ hàng đợi mới có. Lấy qua
  `company.id`.
- Trong 28 tin thật, `company.name` NULL ở **24 dòng** và `location` NULL ở
  **24 dòng**. Cùng một chuyện với `GET /admin/companies`: tài khoản đăng ký rồi
  chưa điền hồ sơ. Màn tra cứu tin lùi về tên giao dịch rồi `Doanh nghiệp #id`,
  và ẩn hẳn dòng nơi làm việc.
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
- Bảy mã lý do của `PATCH /admin/users/{userId}/status` **không được backend
  ràng buộc theo chiều thao tác**: nó nhận cả bảy cho cả khoá lẫn mở. FE tự
  chia bốn/bốn trong `LOCK_REASONS` / `UNLOCK_REASONS` để người duyệt khỏi
  chọn giữa bảy dòng lẫn lộn. Nếu backend về sau có ràng buộc riêng thì cách
  chia này phải sửa theo — chưa kiểm được vì mọi lệnh ghi còn bị 403.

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
- **Cấu hình bộ dựng nhúng trong chính `templateHtml`** (comment base64
  `<!--cv-builder:...-->`), vì backend không có cột nào chứa nó. Mọi trường thêm
  về sau PHẢI có giá trị mặc định: template đã lưu mang cấu hình của bản cũ, và
  `normalizeLayout` trong `Models/cvLayout.ts` là chỗ bù chúng vào. Thiếu một
  trường mà cứ dựng thì CV in ra đúng chữ "undefined" ngay trong CSS.
- **Mục chỉ in ra khi nó đang bật và có trường**, nên một mục bỏ trống không để
  lại tiêu đề trơ trên tờ CV. Cột phụ rỗng thì bộ sinh bỏ luôn thẻ bọc và cả CSS
  của hai cột, không để lại dải trắng rộng bằng một cột.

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
