import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {GrantForm, PeriodForm, PlanForm, SubscriptionSearch} from '../Models/subscription';
import {authHeaders} from './apiHeader';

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

  private base(): string {
    return API_URL + 'admin/subscriptions';
  }

  /* ---------- Gói dịch vụ ---------- */

  /** Mảng phẳng, không phân trang. */
  plans(): Observable<ResponseBackend> {
    const url = this.base() + '/plans';
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  /** Tạo gói. 409 khi mã gói đã có. */
  createPlan(form: PlanForm): Observable<ResponseBackend> {
    const url = this.base() + '/plans';
    return this.http.post<ResponseBackend>(url, this.planBody(form),
      {headers: authHeaders()});
  }

  /**
   * Sửa gói. `code` vẫn phải gửi nhưng KHÔNG đổi được — gửi lại đúng mã cũ.
   * Đăng ký đang chạy giữ bản chụp lúc mua, sửa ở đây không ảnh hưởng tới họ.
   */
  updatePlan(id: number, form: PlanForm): Observable<ResponseBackend> {
    const url = this.base() + '/plans/' + id;
    return this.http.put<ResponseBackend>(url, this.planBody(form),
      {headers: authHeaders()});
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
    const url = this.base() + '/periods';
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  /** Tạo kỳ mua. 409 khi số tháng đó đã có. */
  createPeriod(form: PeriodForm): Observable<ResponseBackend> {
    const url = this.base() + '/periods';
    return this.http.post<ResponseBackend>(url, form,
      {headers: authHeaders()});
  }

  /** Sửa kỳ mua. Body không nhận expectedVersion dù bản ghi có `version`. */
  updatePeriod(id: number, form: PeriodForm): Observable<ResponseBackend> {
    const url = this.base() + '/periods/' + id;
    return this.http.put<ResponseBackend>(url, form,
      {headers: authHeaders()});
  }

  /* ---------- Đăng ký gói ---------- */

  /**
   * Tìm đăng ký gói. Vỏ `PagedItems`.
   *
   * Bộ lọc rỗng phải BỎ KHỎI body: `status: ''` không nằm trong enum nên
   * backend trả 400, giống hệt `POST admin/posts/search`.
   */
  search(query: SubscriptionSearch): Observable<ResponseBackend> {
    const url = this.base() + '/search';

    const body: Record<string, unknown> = {page: query.page, size: query.size};
    for (const [key, value] of Object.entries(query)) {
      if (key !== 'page' && key !== 'size' && value !== undefined
        && value !== null && value !== '') {
        body[key] = value;
      }
    }

    return this.http.post<ResponseBackend>(url, body,
      {headers: authHeaders()});
  }

  /** Gói hiện tại + hạn mức + lịch sử của một doanh nghiệp. `current` có thể null. */
  byCompany(companyId: number): Observable<ResponseBackend> {
    const url = this.base() + '/companies/' + companyId;
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  /**
   * Tặng hoặc gia hạn gói, KHÔNG qua thanh toán. Cả bốn trường bắt buộc và
   * `reason` được ghi vào nhật ký kiểm toán. 409 khi trạng thái không cho phép.
   */
  grant(form: GrantForm): Observable<ResponseBackend> {
    const url = this.base() + '/grant';
    return this.http.post<ResponseBackend>(url,
      {
        companyId: form.companyId,
        planCode: form.planCode,
        months: form.months,
        reason: form.reason.trim()
      },
      {headers: authHeaders()});
  }
}
