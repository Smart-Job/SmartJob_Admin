import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {UserSearch} from '../Models/adminUser';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

/**
 * Người dùng và việc gán vai trò cho họ.
 *
 * Lưu ý về hai endpoint gán/bỏ vai trò: body của POST là MỘT MẢNG THÔ các id
 * (`[1,2,3]`), không phải một object có trường. Bọc vào object là 400.
 */
export class AdminUserService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  search(query: UserSearch): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/users';
    this.idToken = this.tokenService.getToken();

    let params = new HttpParams()
      .set('page', query.page)
      .set('size', query.size);
    // Chỉ gửi khi có giá trị: gửi chuỗi rỗng khiến backend lọc theo rỗng và
    // trả về không gì cả.
    if (query.keyword) {
      params = params.set('keyword', query.keyword);
    }
    if (query.role) {
      params = params.set('role', query.role);
    }

    return this.http.get<ResponseBackend>(this.apiUrl,
      {headers: buildHeaders(this.idToken), params});
  }

  /** Một người dùng, KÈM danh sách vai trò đã gán. */
  getUser(userId: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/users/' + userId;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /** Gán thêm vai trò. Body là mảng thô id, không bọc object. */
  assignRoles(userId: number, roleIds: number[]): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/users/' + userId + '/roles';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, roleIds,
      {headers: buildHeaders(this.idToken)});
  }

  /** Bỏ một vai trò. Id nằm trên URL, không có body. */
  removeRole(userId: number, roleId: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/users/' + userId + '/roles/' + roleId;
    this.idToken = this.tokenService.getToken();
    return this.http.delete<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }
}
