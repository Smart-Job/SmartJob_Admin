import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

/**
 * Vai trò — CHỈ ĐỌC.
 *
 * Cổng quản trị không tạo, sửa hay xoá vai trò; vai trò do backend cài sẵn và
 * ở đây chỉ dùng để gán cho người dùng. Backend vẫn có POST/PUT/DELETE
 * admin/roles nhưng cố tình không bọc vào đây — thêm hàm là mở lại một khu
 * tính năng đã bỏ.
 *
 * Endpoint này trả MẢNG PHẲNG trong data, không phải vỏ phân trang: số vai trò
 * nhỏ nên backend trả hết một lần.
 */
export class RoleService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  /** Toàn bộ vai trò. data là mảng, không kèm permissions của từng vai trò. */
  getRoles(): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/roles';
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }
}
