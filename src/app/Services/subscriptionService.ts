import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {GrantForm, PeriodForm, PlanForm, SubscriptionSearch} from '../Models/subscription';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

/**
 * Gói dịch vụ và đăng ký gói của doanh nghiệp — 9 endpoint.
 *
 * MỌI endpoint ở đây đòi quyền `payment_admin_read`, kể cả lệnh đọc, và tài
 * khoản quản trị hiện có KHÔNG có quyền đó: tất cả trả
 * `403 "Bạn không có quyền thực hiện thao tác này"`. Khác hẳn guard
 * `APP_ADMIN_SUPER_ROLE_ID` vốn chỉ chặn lệnh ghi — đây chặn cả đọc, nên chưa
 * soát được hình dữ liệu nào bằng lệnh gọi thật.
 *
 * Hai lệnh danh sách đầu trả MẢNG PHẲNG, không phân trang; `search()` trả vỏ
 * `PagedItems` (không phải vỏ Spring Page như post search).
 */
export class SubscriptionService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  private base(): string {
    return API_URL + 'admin/subscriptions';
  }

  /* ---------- Gói dịch vụ ---------- */

  /** Mảng phẳng, không phân trang. */
  plans(): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/plans';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /** Tạo gói. 409 khi mã gói đã có. */
  createPlan(form: PlanForm): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/plans';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, this.planBody(form),
      {headers: buildHeaders(this.idToken)});
  }

  /**
   * Sửa gói. `code` vẫn phải gửi nhưng KHÔNG đổi được — gửi lại đúng mã cũ.
   * Đăng ký đang chạy giữ bản chụp lúc mua, sửa ở đây không ảnh hưởng tới họ.
   */
  updatePlan(id: number, form: PlanForm): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/plans/' + id;
    this.idToken = this.tokenService.getToken();
    return this.http.put<ResponseBackend>(this.apiUrl, this.planBody(form),
      {headers: buildHeaders(this.idToken)});
  }

  /**
   * Suất rỗng phải gửi là `null`, KHÔNG phải 0 và không phải bỏ trường.
   *
   * Spec ghi "Empty quota = unlimited", nên 0 là "không được đăng tin nào" —
   * nghĩa ngược hẳn với ý người dùng để trống ô.
   */
  private planBody(form: PlanForm): Record<string, unknown> {
    return {
      code: form.code.trim(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      monthlyPrice: form.monthlyPrice,
      postQuota: form.postQuota,
      featuredQuota: form.featuredQuota,
      featuredDays: form.featuredDays,
      interviewMinutes: form.interviewMinutes,
      postVisibleDays: form.postVisibleDays,
      listingPriority: form.listingPriority,
      badgeLabel: form.badgeLabel.trim() || null,
      sortOrder: form.sortOrder,
      active: form.active
    };
  }

  /* ---------- Kỳ mua ---------- */

  /** Mảng phẳng, không phân trang. */
  periods(): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/periods';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /** Tạo kỳ mua. 409 khi số tháng đó đã có. */
  createPeriod(form: PeriodForm): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/periods';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, form,
      {headers: buildHeaders(this.idToken)});
  }

  /** Sửa kỳ mua. Body không nhận expectedVersion dù bản ghi có `version`. */
  updatePeriod(id: number, form: PeriodForm): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/periods/' + id;
    this.idToken = this.tokenService.getToken();
    return this.http.put<ResponseBackend>(this.apiUrl, form,
      {headers: buildHeaders(this.idToken)});
  }

  /* ---------- Đăng ký gói ---------- */

  /**
   * Tìm đăng ký gói. Vỏ `PagedItems`.
   *
   * Bộ lọc rỗng phải BỎ KHỎI body: `status: ''` không nằm trong enum nên
   * backend trả 400, giống hệt `POST admin/posts/search`.
   */
  search(query: SubscriptionSearch): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/search';
    this.idToken = this.tokenService.getToken();

    const body: Record<string, unknown> = {page: query.page, size: query.size};
    for (const [key, value] of Object.entries(query)) {
      if (key !== 'page' && key !== 'size' && value !== undefined
        && value !== null && value !== '') {
        body[key] = value;
      }
    }

    return this.http.post<ResponseBackend>(this.apiUrl, body,
      {headers: buildHeaders(this.idToken)});
  }

  /** Gói hiện tại + hạn mức + lịch sử của một doanh nghiệp. `current` có thể null. */
  byCompany(companyId: number): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/companies/' + companyId;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Tặng hoặc gia hạn gói, KHÔNG qua thanh toán. Cả bốn trường bắt buộc và
   * `reason` được ghi vào nhật ký kiểm toán. 409 khi trạng thái không cho phép.
   */
  grant(form: GrantForm): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/grant';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl,
      {
        companyId: form.companyId,
        planCode: form.planCode,
        months: form.months,
        reason: form.reason.trim()
      },
      {headers: buildHeaders(this.idToken)});
  }
}
