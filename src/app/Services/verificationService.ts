import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {VerificationSearch} from '../Models/verification';
import {authHeaders} from './apiHeader';

/**
 * Duyệt xác minh doanh nghiệp.
 *
 * Khác nhóm template CV: search ở đây là GET với query param, không phải POST
 * với body. Approve và reject đều đòi expectedVersion để chặn hai người duyệt
 * cùng một yêu cầu.
 */
export class VerificationService {
  constructor(private http: HttpClient) {
  }

  private base(): string {
    return API_URL + 'admin/company-verification-requests';
  }

  search(query: VerificationSearch): Observable<ResponseBackend> {
    const url = this.base();

    // Chỉ gửi keyword khi có chữ: gửi chuỗi rỗng khiến backend lọc theo rỗng
    // ở một số endpoint và trả về không gì cả.
    let params = new HttpParams()
      .set('status', query.status)
      .set('page', query.page)
      .set('size', query.size);
    if (query.keyword) {
      params = params.set('keyword', query.keyword);
    }
    // Khoảng ngày nộp: backend đọc Instant nên chuỗi rỗng là 400 — chỉ gửi khi có.
    if (query.submittedFrom) {
      params = params.set('submittedFrom', query.submittedFrom);
    }
    if (query.submittedTo) {
      params = params.set('submittedTo', query.submittedTo);
    }

    return this.http.get<ResponseBackend>(url,
      {headers: authHeaders(), params});
  }

  /**
   * Hồ sơ của một lần nộp: `{company, verificationRequest}`.
   *
   * KHÔNG còn kèm `histories` — bản trước có, lần deploy 29/10/2026 đã bỏ.
   * Muốn lịch sử thì gọi thêm `getHistories()`.
   */
  getDossier(requestId: number): Observable<ResponseBackend> {
    const url = this.base() + '/' + requestId;
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  /** Lịch sử xử lý của một lần nộp. data là mảng phẳng. */
  getHistories(requestId: number): Observable<ResponseBackend> {
    const url = this.base() + '/' + requestId + '/histories';
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  approve(id: number, expectedVersion: number, note: string): Observable<ResponseBackend> {
    const url = this.base() + '/' + id + '/approve';
    return this.http.post<ResponseBackend>(url, {expectedVersion, note},
      {headers: authHeaders()});
  }

  reject(id: number, expectedVersion: number, rejectionReason: string,
         note: string): Observable<ResponseBackend> {
    const url = this.base() + '/' + id + '/reject';
    return this.http.post<ResponseBackend>(url,
      {expectedVersion, rejectionReason, note},
      {headers: authHeaders()});
  }
}
