import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {authHeaders} from './apiHeader';

/**
 * Danh mục địa giới hành chính — dùng chung với cổng doanh nghiệp, không nằm
 * dưới `admin/`.
 *
 * Cổng quản trị chỉ cần danh sách tỉnh/thành để lọc doanh nghiệp theo
 * `provinceCode`; phường/xã (`/provinces/{code}/wards`) chưa có màn nào lọc
 * theo nên không bọc.
 */
export class AddressService {
  constructor(private http: HttpClient) {
  }

  /** Mọi tỉnh/thành. data là MẢNG PHẲNG `Province[]`, không phân trang. */
  provinces(): Observable<ResponseBackend> {
    const url = API_URL + 'addresses/provinces';
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }
}
