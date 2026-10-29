import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {buildHeaders} from './apiHeader';
import {toFileUrl} from './fileUrl';
import {TokenService} from './tokenService';

/**
 * Giấy tờ doanh nghiệp nộp.
 *
 * LÝ DO SERVICE NÀY TỒN TẠI: `/files/{id}/download` đòi header
 * `Authorization`. Thẻ `<a href target="_blank">` và `<img src>` KHÔNG gửi
 * được header, nên mở kiểu đó luôn trả
 * `401 You need to log in to perform this action`.
 *
 * Vậy nội dung file phải tải bằng HttpClient (có gắn token) thành Blob, rồi
 * mới đưa cho trình duyệt qua `URL.createObjectURL`. Điều này đúng cho MỌI
 * đường file backend trả: `businessRegistrationDocumentUrl`,
 * `tradeLicenseUrl`, `logoUrl`, `imageUrls`, `thumbnailUrl`.
 */
export class FileService {
  constructor(private http: HttpClient) {
  }

  apiUrl: string | undefined;
  idToken: string | undefined;
  tokenService: TokenService = new TokenService();

  /** Tên file và nhóm giấy tờ, để hiện ra trước khi tải nội dung về. */
  getInfo(fileId: number): Observable<ResponseBackend> {
    this.apiUrl = API_URL + 'files/' + fileId;
    this.idToken = this.tokenService.getToken();
    return this.http.get<ResponseBackend>(this.apiUrl, {headers: buildHeaders(this.idToken)});
  }

  /**
   * Tải nội dung file về dạng Blob.
   *
   * `download=false` thì backend trả `Content-Disposition: inline`,
   * `download=true` thì trả `attachment`. Với Blob thì header đó không còn
   * tác dụng gì — ta tự quyết định xem tại chỗ hay lưu xuống máy — nhưng vẫn
   * gửi đúng cờ để log phía backend phản ánh đúng ý định.
   *
   * Nhận URL đầy đủ chứ không nhận id, vì hồ sơ công ty chỉ trả URL.
   */
  fetchBlob(url: string, download: boolean): Observable<Blob> {
    this.idToken = this.tokenService.getToken();
    // Chuẩn hoá trước: có endpoint trả URL đầy đủ, có chỗ trả đường tương đối.
    // Rồi cắt phần query sẵn có để tự đặt lại cờ download.
    const clean = toFileUrl(url).split('?')[0];
    return this.http.get(clean, {
      headers: buildHeaders(this.idToken),
      params: new HttpParams().set('download', download),
      responseType: 'blob'
    });
  }
}

/**
 * Lưu Blob xuống máy người dùng.
 *
 * Dùng thẻ `<a download>` bấm bằng mã, KHÔNG dùng `window.open`: sau một lệnh
 * gọi mạng bất đồng bộ thì chuỗi tương tác người dùng đã đứt, và trình duyệt
 * chặn popup. Thẻ `<a>` thì không bị chặn.
 */
export function saveBlob(blob: Blob, fileName: string): void {
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName || 'tai-lieu';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Thu hồi ngay sau khi bấm: Chrome đã kịp giữ tham chiếu để tải.
  URL.revokeObjectURL(href);
}
