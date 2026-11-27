import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {PostFilter} from '../Models/post';
import {ResponseBackend} from '../Models/response';
import {authHeaders} from './apiHeader';

/**
 * Tin tuyển dụng ở góc nhìn quản trị.
 *
 * `search()` là đường duy nhất lấy danh sách tin, và nó trả vỏ Spring Page
 * (`content`/`totalElements`/`number`) chứ KHÔNG phải `PagedItems` như mọi API
 * admin khác. Đọc sai tên trường thì bảng rỗng mà không có lỗi nào báo.
 *
 * KHÔNG bọc `GET /admin/posts/moderation-queue`: màn hàng đợi đã bỏ, và `search()`
 * lọc được theo `moderationStatus` nên làm được đúng việc đó mà còn lọc thêm
 * được theo vòng đời tin, theo doanh nghiệp, theo tài khoản người đăng.
 *
 * Hai hành động còn lại — hide và restore — đều đòi `expectedVersion` và một
 * `reason` không rỗng. Duyệt và từ chối nội dung đã bỏ khỏi phạm vi; xem ghi
 * chú ở khối hành động bên dưới.
 */
export class PostService {
  constructor(private http: HttpClient) {
  }

  private base(): string {
    return API_URL + 'admin/posts';
  }

  /**
   * Tìm tin đầy đủ. POST với body, và trả vỏ Spring Page — không phải
   * PagedItems như hàng đợi. Mỗi dòng là một tin ĐẦY ĐỦ (cùng hình với
   * `GET /{id}`), nên đây là đường duy nhất lọc được theo trạng thái vòng đời,
   * theo doanh nghiệp, theo tài khoản người đăng.
   *
   * Lọc rỗng phải BỎ KHỎI BODY, không gửi chuỗi rỗng hay null: `status: ''`
   * không nằm trong enum nên backend trả 400 "Body request không hợp lệ".
   */
  search(filter: PostFilter): Observable<ResponseBackend> {
    const url = this.base() + '/search';

    const body: Record<string, unknown> = {page: filter.page, size: filter.size};
    for (const [key, value] of Object.entries(filter)) {
      if (key !== 'page' && key !== 'size' && value !== undefined
        && value !== null && value !== '') {
        body[key] = value;
      }
    }

    return this.http.post<ResponseBackend>(url, body,
      {headers: authHeaders()});
  }

  /** Một tin, đầy đủ nội dung để đọc mà xét. */
  getById(id: number): Observable<ResponseBackend> {
    const url = this.base() + '/' + id;
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  /** Lịch sử kiểm duyệt của một tin. Vỏ PagedItems. */
  moderationHistories(id: number, page: number, size: number): Observable<ResponseBackend> {
    const url = this.base() + '/' + id + '/moderation-histories';
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ResponseBackend>(url,
      {headers: authHeaders(), params});
  }

  /* ---------- Hai hành động kiểm duyệt ---------- */
  //
  // KHÔNG bọc `POST /{id}/approve` và `POST /{id}/reject`, dù backend có cả
  // hai: đã bỏ khỏi phạm vi cổng này theo yêu cầu. Đừng thêm lại khi thấy
  // thiếu — đó là chủ ý, không phải việc còn dở.
  //
  // Vì vậy ở đây cũng không còn chỗ nào dùng `expectedContentRevision`: chỉ
  // approve và reject đòi số đó. Hide và restore chỉ cần `expectedVersion`.

  /** Ẩn tin vi phạm. `reason` BẮT BUỘC. Không cần contentRevision. */
  hide(id: number, expectedVersion: number, reason: string): Observable<ResponseBackend> {
    const url = this.base() + '/' + id + '/hide';
    return this.http.post<ResponseBackend>(url, {expectedVersion, reason},
      {headers: authHeaders()});
  }

  /** Gỡ quyết định ẩn. `reason` BẮT BUỘC. */
  restore(id: number, expectedVersion: number, reason: string): Observable<ResponseBackend> {
    const url = this.base() + '/' + id + '/restore';
    return this.http.post<ResponseBackend>(url, {expectedVersion, reason},
      {headers: authHeaders()});
  }
}
