import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {CompanySearch, CompanyVerificationStatusUpdate} from '../Models/company';
import {ResponseBackend} from '../Models/response';
import {authHeaders} from './apiHeader';

/**
 * Doanh nghiệp ở góc nhìn quản trị.
 *
 * Cố tình KHÔNG bọc `PATCH admin/companies/{companyId}` (sửa toàn bộ hồ sơ
 * công ty). Endpoint đó đòi 11 trường bắt buộc gồm địa chỉ, ngành nghề và
 * lĩnh vực hoạt động — tức là phải có thêm các API lookup và dựng lại nguyên
 * cái form hồ sơ công ty của cổng doanh nghiệp. Việc của quản trị là *xét*
 * hồ sơ, không phải gõ lại hồ sơ.
 */
export class CompanyService {
  constructor(private http: HttpClient) {
  }

  private base(): string {
    return API_URL + 'admin/companies';
  }

  search(query: CompanySearch): Observable<ResponseBackend> {
    const url = this.base();

    // Chỉ gửi trường có giá trị: gửi chuỗi rỗng là lọc theo rỗng và về tay không.
    let params = new HttpParams()
      .set('page', query.page)
      .set('size', query.size);
    if (query.keyword) {
      params = params.set('keyword', query.keyword);
    }
    if (query.verificationStatus) {
      params = params.set('verificationStatus', query.verificationStatus);
    }
    if (query.companyType) {
      params = params.set('companyType', query.companyType);
    }
    // So với null chứ không lấy falsy: mã tỉnh là số, đừng để một mã 0 (nếu
    // có) bị nuốt mất.
    if (query.provinceCode !== null && query.provinceCode !== undefined) {
      params = params.set('provinceCode', query.provinceCode);
    }
    // Backend đọc hai mốc là Instant: chuỗi rỗng thành 400 chứ không phải
    // "không lọc", nên chỉ gửi khi có. Dấu '+' của múi giờ được HttpParams mã
    // hoá thành %2B, server không đọc nhầm thành dấu cách.
    if (query.createdFrom) {
      params = params.set('createdFrom', query.createdFrom);
    }
    if (query.createdTo) {
      params = params.set('createdTo', query.createdTo);
    }
    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }
    if (query.sortDirection) {
      params = params.set('sortDirection', query.sortDirection);
    }

    return this.http.get<ResponseBackend>(url,
      {headers: authHeaders(), params});
  }

  /** Hồ sơ công ty kèm `version` cho khoá lạc quan. */
  getById(companyId: number): Observable<ResponseBackend> {
    const url = this.base() + '/' + companyId;
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  /** Hồ sơ công ty KÈM số tin và số đơn ứng tuyển. Gói gọn hơn gọi getById rồi đếm. */
  getOverview(companyId: number): Observable<ResponseBackend> {
    const url = this.base() + '/' + companyId + '/overview';
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  /** Lịch sử xác minh của công ty, gộp mọi lần nộp. data là mảng phẳng. */
  getVerificationHistories(companyId: number): Observable<ResponseBackend> {
    const url = this.base() + '/' + companyId + '/verification-histories';
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  /**
   * Đặt lại trạng thái xác minh của công ty — đây là đường để **thu hồi** xác
   * minh đã cấp (đặt về REJECTED hoặc NOT_SUBMITTED).
   *
   * Khác với approve/reject trong verificationService: những cái đó xử lý một
   * HỒ SƠ đang chờ, còn cái này sửa trạng thái của chính CÔNG TY.
   */
  updateVerificationStatus(companyId: number,
                           body: CompanyVerificationStatusUpdate): Observable<ResponseBackend> {
    const url = this.base() + '/' + companyId + '/verification-status';
    return this.http.patch<ResponseBackend>(url, body,
      {headers: authHeaders()});
  }
}
