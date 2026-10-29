import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {PostQueueSearch} from '../Models/post';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

/**
 * Kiểm duyệt tin tuyển dụng.
 *
 * Hai đường tìm tin, trả về HAI VỎ PHÂN TRANG KHÁC NHAU — đọc sai tên trường
 * thì bảng rỗng mà không có lỗi nào báo:
 * - `moderationQueue()` -> GET, vỏ PagedItems (`items`/`totalItems`/`page`)
 * - `search()`          -> POST, vỏ Spring Page (`content`/`totalElements`/`number`)
 *
 * Mọi hành động đều đòi `expectedVersion`. Riêng approve và reject còn đòi
 * `expectedContentRevision`: nếu doanh nghiệp sửa tin trong lúc quản trị đang
 * xem thì số này lệch và backend từ chối, khỏi duyệt nhầm nội dung đã đổi.
 */
export class PostService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  private base(): string {
    return API_URL + 'admin/posts';
  }

  /** Hàng đợi kiểm duyệt. Vỏ PagedItems. */
  moderationQueue(query: PostQueueSearch): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/moderation-queue';
    this.idToken = this.tokenService.getToken();

    let params = new HttpParams()
      .set('status', query.status)
      .set('page', query.page)
      .set('size', query.size);
    if (query.keyword) {
      params = params.set('keyword', query.keyword);
    }

    return this.http.get<ResponseBackend>(this.apiUrl,
      {headers: buildHeaders(this.idToken), params});
  }

  /**
   * Tìm tin đầy đủ. POST với body, và trả vỏ Spring Page — không phải
   * PagedItems như hàng đợi. Dùng khi cần cả nội dung tin, không chỉ trạng thái.
   */
  search(body: {page: number; size: number; keyword?: string; companyId?: number;
    status?: string; moderationStatus?: string}): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/search';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, body,
      {headers: buildHeaders(this.idToken)});
  }

  /** Một tin, đầy đủ nội dung để đọc mà xét. */
  getById(id: number): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + id;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /** Lịch sử kiểm duyệt của một tin. Vỏ PagedItems. */
  moderationHistories(id: number, page: number, size: number): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + id + '/moderation-histories';
    this.idToken = this.tokenService.getToken();
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ResponseBackend>(this.apiUrl,
      {headers: buildHeaders(this.idToken), params});
  }

  /* ---------- Bốn hành động kiểm duyệt ---------- */

  /** Duyệt nội dung. `note` tuỳ chọn. */
  approve(id: number, expectedVersion: number, expectedContentRevision: number,
          note: string): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + id + '/approve';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl,
      {expectedVersion, expectedContentRevision, note},
      {headers: buildHeaders(this.idToken)});
  }

  /** Từ chối nội dung. `reason` BẮT BUỘC, `note` tuỳ chọn. */
  reject(id: number, expectedVersion: number, expectedContentRevision: number,
         reason: string, note: string): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + id + '/reject';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl,
      {expectedVersion, expectedContentRevision, reason, note},
      {headers: buildHeaders(this.idToken)});
  }

  /** Ẩn tin vi phạm. `reason` BẮT BUỘC. Không cần contentRevision. */
  hide(id: number, expectedVersion: number, reason: string): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + id + '/hide';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {expectedVersion, reason},
      {headers: buildHeaders(this.idToken)});
  }

  /** Gỡ quyết định ẩn. `reason` BẮT BUỘC. */
  restore(id: number, expectedVersion: number, reason: string): Observable<ResponseBackend> {
    this.apiUrl = this.base() + '/' + id + '/restore';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, {expectedVersion, reason},
      {headers: buildHeaders(this.idToken)});
  }
}
