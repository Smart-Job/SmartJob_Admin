import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {DashboardQuery} from '../Models/dashboard';
import {CallBillingSearch, OrderSearch} from '../Models/payment';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

/**
 * Đơn thanh toán, phút gọi, doanh thu, đối soát — 7 endpoint.
 *
 * Cùng cảnh với SubscriptionService: mọi endpoint đòi `payment_admin_read` và
 * tài khoản hiện có không có quyền đó, nên cả đọc lẫn ghi đều trả 403. Hình dữ
 * liệu trong Models/payment.ts lấy từ spec, CHƯA soát bằng lệnh gọi thật.
 *
 * Hai lệnh tìm trả vỏ `PagedItems`. Hai lệnh thống kê trả object phẳng.
 */
export class PaymentService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  private base(): string {
    return API_URL + 'admin/payments';
  }

  /** Bỏ mọi trường rỗng khỏi body: giá trị enum rỗng làm backend trả 400. */
  private filterBody(query: Record<string, unknown>): Record<string, unknown> {
    const body: Record<string, unknown> = {page: query['page'], size: query['size']};
    for (const [key, value] of Object.entries(query)) {
      if (key !== 'page' && key !== 'size' && value !== undefined
        && value !== null && value !== '') {
        body[key] = value;
      }
    }
    return body;
  }

  /* ---------- Đơn thanh toán ---------- */

  /** Tìm đơn. Vỏ PagedItems. Dòng danh sách KHÔNG kèm `gatewayLogs`. */
  searchOrders(query: OrderSearch): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/orders/search';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl,
      this.filterBody(query as unknown as Record<string, unknown>),
      {headers: buildHeaders(this.idToken)});
  }

  /**
   * Chi tiết một đơn, tra theo MÃ đơn chứ không phải id.
   *
   * Mã đi vào đường dẫn nên phải encode: mã do backend sinh, nhưng ô tìm kiếm
   * cho người dùng gõ tay, và một dấu `/` lọt vào là vỡ đường dẫn.
   */
  getOrder(code: string): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/orders/' + encodeURIComponent(code);
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Hỏi lại cổng thanh toán ngay bây giờ (QueryDR). CHỈ chạy với đơn đang chờ;
   * gọi trên đơn đã chốt thì 409. Không có body.
   */
  requeryOrder(code: string): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/orders/' + encodeURIComponent(code) + '/requery';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {},
      {headers: buildHeaders(this.idToken)});
  }

  /* ---------- Phút gọi ---------- */

  /** Tìm phút gọi theo buổi phỏng vấn. Vỏ PagedItems. */
  searchCallBillings(query: CallBillingSearch): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/call-billings/search';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl,
      this.filterBody(query as unknown as Record<string, unknown>),
      {headers: buildHeaders(this.idToken)});
  }

  /**
   * Quyết toán phút gọi bằng tay, dùng thời lượng gọi hiện tại.
   *
   * Đường dẫn nhận `interviewId`, KHÔNG phải `id` của bản ghi phút gọi — hai
   * số khác nhau và dòng danh sách trả về cả hai. Không có body.
   */
  settleCallBilling(interviewId: number): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/call-billings/' + interviewId + '/settle';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {},
      {headers: buildHeaders(this.idToken)});
  }

  /* ---------- Doanh thu và đối soát ---------- */

  /**
   * Thống kê doanh thu. `from` và `to` đều tuỳ chọn — không gửi thì backend tự
   * chọn khoảng, và `label` trong kết quả nói khoảng đó là gì.
   */
  stats(from?: string, to?: string): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/stats';
    this.idToken = this.tokenService.getToken();

    let params = new HttpParams();
    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }

    return this.http.get<ResponseBackend>(this.apiUrl,
      {headers: buildHeaders(this.idToken), params});
  }

  /**
   * Cùng endpoint `stats` nhưng ở CHẾ ĐỘ NGÀY LỊCH cho trang tổng quan:
   * `dateFrom/dateTo` (`yyyy-MM-dd`, tính cả hai đầu, giờ Việt Nam) và
   * `groupBy`. Chế độ này mới trả `revenueSeries` lấp đủ số 0.
   *
   * Tách hàm riêng thay vì thêm tham số vào `stats()`: backend trả 400 nếu nhận
   * cùng lúc mốc giờ `from/to` kiểu cũ với tham số ngày lịch, nên hai chế độ
   * không bao giờ được đi chung một request. `groupBy` luôn gửi — nó là thứ bật
   * chế độ ngày lịch khi không có ngày (lần tải mặc định).
   */
  dashboardStats(query: DashboardQuery): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/stats';
    this.idToken = this.tokenService.getToken();

    let params = new HttpParams().set('groupBy', query.groupBy);
    if (query.from) {
      params = params.set('dateFrom', query.from);
    }
    if (query.to) {
      params = params.set('dateTo', query.to);
    }

    return this.http.get<ResponseBackend>(this.apiUrl,
      {headers: buildHeaders(this.idToken), params});
  }

  /** Đối soát: năm danh sách lệch kèm cờ `clean`. Không có tham số. */
  reconciliation(): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/reconciliation';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }
}
