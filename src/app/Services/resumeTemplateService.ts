import {HttpClient} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {
  ResumeTemplateCreate,
  ResumeTemplateSearch,
  ResumeTemplateUpdate
} from '../Models/resumeTemplate';
import {buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';

/**
 * Quản trị template CV. Cần quyền resume_template_manage.
 *
 * Dùng như các service khác của dự án:
 *   resumeTemplateService: ResumeTemplateService = new ResumeTemplateService(this.http);
 *
 * Spec thật (/v3/api-docs) chỉ có 5 endpoint admin cho khu này. `POST
 * /{id}/revisions` của tài liệu Bruno KHÔNG còn tồn tại — PUT là đường duy
 * nhất để đổi bố cục, và nó trả về revisionId/revisionNo mới.
 */
export class ResumeTemplateService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  /** Tạo template kèm revision đầu tiên. */
  create(template: ResumeTemplateCreate): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/resume-templates';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, template, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Lấy một template đầy đủ, KÈM templateHtml và version.
   *
   * Màn chi tiết gọi hàm này chứ không nhận dữ liệu truyền qua router state:
   * state mất khi mở link ở tab mới, và search thì không trả templateHtml.
   */
  getById(id: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/resume-templates/' + id;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Tìm template cho admin, gồm cả mẫu đã tắt.
   * Response data là vỏ PagedItems; mỗi item KHÔNG có templateHtml.
   */
  search(query: ResumeTemplateSearch): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/resume-templates/search';
    this.idToken = this.tokenService.getToken();
    return this.http.post<ResponseBackend>(this.apiUrl, query, {headers: buildHeaders(this.idToken)});
  }

  /** Cập nhật toàn bộ: tên, mô tả, trạng thái và bố cục HTML trong một request. */
  update(id: number, template: ResumeTemplateUpdate): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/resume-templates/' + id;
    this.idToken = this.tokenService.getToken();
    return this.http.put<ResponseBackend>(this.apiUrl, template, {headers: buildHeaders(this.idToken)});
  }

  /** Bật hoặc tắt template trong danh mục ứng viên. */
  setActive(id: number, active: boolean): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'admin/resume-templates/' + id + '/active';
    this.idToken = this.tokenService.getToken();
    return this.http.patch<ResponseBackend>(this.apiUrl, {active},
      {headers: buildHeaders(this.idToken)});
  }
}
