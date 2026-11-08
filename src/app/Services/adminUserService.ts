import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {StatusChange, UserSearch} from '../Models/adminUser';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

/**
 * Người dùng ở góc nhìn quản trị — bọc đủ năm endpoint còn lại.
 *
 * Backend đã bỏ hẳn khu vai trò/quyền trong lần deploy 29/10/2026: ba endpoint
 * `GET /admin/roles`, `POST /admin/users/{id}/roles` và
 * `DELETE /admin/users/{id}/roles/{roleId}` đều trả 404 và không có cái thay
 * thế. Vì vậy ở đây không có `assignRoles()` / `removeRole()`.
 */
export class AdminUserService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  private base(): string {
    return API_URL + 'admin/users';
  }

  /**
   * Tra cứu. Trả `PagedItems` (items/totalItems/page), không phải Page của Spring.
   *
   * Chỉ gửi tham số nào có giá trị: gửi chuỗi rỗng khiến backend lọc theo rỗng
   * và trả về không gì cả. Riêng `active` và `emailVerified` phải so với null —
   * `false` là giá trị lọc thật.
   *
   * KHÔNG có tham số `status`: backend lặng lẽ bỏ qua và trả về toàn bộ danh
   * sách, xem ghi chú ở AccountStatus.
   */
  search(query: UserSearch): Observable<ResponseBackend> {
    this.apiUrl = this.base();
    this.idToken = this.tokenService.getToken();

    let params = new HttpParams()
      .set('page', query.page)
      .set('size', query.size);
    if (query.keyword) {
      params = params.set('keyword', query.keyword);
    }
    if (query.role) {
      params = params.set('role', query.role);
    }
    if (query.active !== null) {
      params = params.set('active', query.active);
    }
    if (query.emailVerified !== null) {
      params = params.set('emailVerified', query.emailVerified);
    }
    // Khoảng ngày và sắp xếp: chỉ gửi khi có. Backend đọc các mốc ngày là
    // Instant, nên chuỗi rỗng thành 400 chứ không phải "không lọc".
    const optional: (keyof UserSearch)[] = ['createdFrom', 'createdTo', 'lastLoginFrom',
      'lastLoginTo', 'sortBy', 'sortDirection'];
    for (const key of optional) {
      const value = query[key];
      if (typeof value === 'string' && value !== '') {
        params = params.set(key, value);
      }
    }

    return this.http.get<ResponseBackend>(this.apiUrl,
      {headers: buildHeaders(this.idToken), params});
  }

  /** Chi tiết một tài khoản. data là AdminUserDetail. */
  getById(userId: number): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + userId;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /** Tổng quan hoạt động. Chỉ có nội dung thật với tài khoản doanh nghiệp. */
  getOverview(userId: number): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + userId + '/overview';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Lịch sử khoá/mở.
   *
   * CÓ PHÂN TRANG — `PagedItems`, không phải mảng phẳng. Lịch sử xác minh doanh
   * nghiệp thì trả mảng phẳng, hai chỗ khác nhau nên đừng chép qua.
   */
  getStatusHistories(userId: number, page: number, size: number): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + userId + '/status-histories';
    this.idToken = this.tokenService.getToken();

    const params = new HttpParams()
      .set('page', page)
      .set('size', size);

    return this.http.get<ResponseBackend>(this.apiUrl,
      {headers: buildHeaders(this.idToken), params});
  }

  /**
   * Khoá hoặc mở tài khoản. `active` là trạng thái MUỐN CÓ: khoá thì gửi false.
   *
   * Cả ba trường đều bắt buộc — thiếu `active` thì backend trả 400 "Trạng thái
   * tài khoản không được để trống", thiếu `expectedVersion` hoặc `reasonCode`
   * thì "must not be null".
   *
   * Tính tới 30/10/2026 endpoint này vẫn trả 403 cho MỌI lệnh gọi:
   * "Admin mutations require APP_ADMIN_SUPER_ROLE_ID...". Đó là cấu hình phía
   * backend, không phải lỗi của chỗ này — body đã đúng khuôn, đã kiểm bằng
   * cách gửi expectedVersion sai có ý (vẫn 403 chứ không ra 409).
   */
  setStatus(userId: number, change: StatusChange): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + userId + '/status';
    this.idToken = this.tokenService.getToken();
    return this.http.patch<ResponseBackend>(this.apiUrl, change,
      {headers: buildHeaders(this.idToken)});
  }
}
