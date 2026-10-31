import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {DashboardQuery} from '../Models/dashboard';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

/**
 * Số liệu tổng quan.
 *
 * Bốn endpoint cùng một bộ query nên dùng chung một hàm. Bỏ trống `from`/`to`
 * thì backend tự lấy 30 ngày gần nhất.
 *
 * `companies` và `posts` có thêm `pendingLimit` (mặc định 5) giới hạn số dòng
 * "chờ lâu nhất"; để mặc định vì năm dòng là vừa đủ cho một trang tổng quan.
 */
export class DashboardService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  private get(name: string, query: DashboardQuery): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/dashboard/' + name;
    this.idToken = this.tokenService.getToken();

    let params = new HttpParams().set('groupBy', query.groupBy);
    // Chỉ gửi khi có: gửi chuỗi rỗng là 400 `Invalid format`, không phải bỏ qua.
    if (query.from) {
      params = params.set('from', query.from);
    }
    if (query.to) {
      params = params.set('to', query.to);
    }

    return this.http.get<ResponseBackend>(this.apiUrl,
      {headers: buildHeaders(this.idToken), params});
  }

  accounts(query: DashboardQuery): Observable<ResponseBackend> {
    return this.get('accounts', query);
  }

  companies(query: DashboardQuery): Observable<ResponseBackend> {
    return this.get('companies', query);
  }

  posts(query: DashboardQuery): Observable<ResponseBackend> {
    return this.get('posts', query);
  }

  applications(query: DashboardQuery): Observable<ResponseBackend> {
    return this.get('applications', query);
  }
}
