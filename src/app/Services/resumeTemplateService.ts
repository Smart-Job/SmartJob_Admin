import {HttpClient} from '@angular/common/http';
import {Observable, of, switchMap} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {
  ResumeTemplateCreate,
  ResumeTemplateDetail,
  ResumeTemplateSearch,
  ResumeTemplateUpdate
} from '../Models/resumeTemplate';
import {authHeaders} from './apiHeader';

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

  /** Tạo template kèm revision đầu tiên. */
  create(template: ResumeTemplateCreate): Observable<ResponseBackend> {
    const url = API_URL + 'admin/resume-templates';
    return this.http.post<ResponseBackend>(url, template, {headers: authHeaders()});
  }

  /**
   * Lấy một template đầy đủ, KÈM templateHtml và version.
   *
   * Màn chi tiết gọi hàm này chứ không nhận dữ liệu truyền qua router state:
   * state mất khi mở link ở tab mới, và search thì không trả templateHtml.
   */
  getById(id: number): Observable<ResponseBackend> {
    const url = API_URL + 'admin/resume-templates/' + id;
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  /**
   * Tìm template cho admin, gồm cả mẫu đã tắt.
   * Response data là vỏ PagedItems; mỗi item KHÔNG có templateHtml.
   */
  search(query: ResumeTemplateSearch): Observable<ResponseBackend> {
    const url = API_URL + 'admin/resume-templates/search';
    return this.http.post<ResponseBackend>(url, query, {headers: authHeaders()});
  }

  /** Cập nhật toàn bộ: tên, mô tả, trạng thái và bố cục HTML trong một request. */
  update(id: number, template: ResumeTemplateUpdate): Observable<ResponseBackend> {
    const url = API_URL + 'admin/resume-templates/' + id;
    return this.http.put<ResponseBackend>(url, template, {headers: authHeaders()});
  }

  /**
   * Bật hoặc tắt template trong danh mục ứng viên.
   *
   * Backend đòi `expectedVersion` (khoá lạc quan) cùng `active`, thiếu là 400.
   * Kết quả search không có `version`, nên đọc GET /{id} ngay trước khi PATCH
   * để luôn gửi đúng số mới nhất — kể cả khi mẫu vừa được sửa ở tab khác.
   */
  setActive(id: number, active: boolean): Observable<ResponseBackend> {
    const url = API_URL + 'admin/resume-templates/' + id + '/active';
    return this.getById(id).pipe(
      switchMap((detail: ResponseBackend) => {
        const version = (detail.data as ResumeTemplateDetail | undefined)?.version;
        if (!detail.success || version === undefined || version === null) {
          return of(detail.success ? {...detail, success: false} : detail);
        }
        return this.http.patch<ResponseBackend>(url, {expectedVersion: version, active},
          {headers: authHeaders()});
      })
    );
  }
}
