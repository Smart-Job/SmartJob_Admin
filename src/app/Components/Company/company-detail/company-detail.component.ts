// Hồ sơ một doanh nghiệp: /companies/:id
//
// Gộp ba endpoint: overview (hồ sơ + số tin + số đơn), lịch sử xác minh, và
// đổi trạng thái xác minh — đây là đường để THU HỒI xác minh đã cấp.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  CompanyDetail,
  CompanyOverview,
  VerificationHistory,
  companyTone
} from '../../../Models/company';
import {ResponseBackend} from '../../../Models/response';
import {CompanyService} from '../../../Services/companyService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {DocViewComponent} from '../../Share/doc-view/doc-view.component';
import {AuthImageDirective} from '../../../Directives/authImage.directive';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';
import {detailLoadError, joinPlace, labelOf} from '../../../Services/screenText';

@Component({
  selector: 'app-company-detail',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, RouterLink, TranslateModule, MenuComponent,
    DocViewComponent, AuthImageDirective],
  templateUrl: './company-detail.component.html',
  styleUrl: './company-detail.component.scss'
})
export class CompanyDetailComponent implements OnInit {
  readonly tone = companyTone;

  companyId: number | null = null;
  company: CompanyDetail | null = null;

  /** Số đếm từ `/overview`. Phần phụ: hỏng thì vẫn xem được hồ sơ. */
  postCount: number | null = null;
  /** Map mã trạng thái -> số lượng, đọc động vì spec khai là `object`. */
  postsByStatus: {key: string; count: number}[] = [];
  overviewError: string = '';

  histories: VerificationHistory[] = [];
  historyError: string = '';

  loading: boolean = false;
  loadError: string = '';

  /** Khung đổi trạng thái xác minh đang mở hay không. */
  changing: boolean = false;
  note: string = '';
  noteError: string = '';
  sending: boolean = false;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  companyService: CompanyService = new CompanyService(this.http);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loadError = this.translate.instant('co.notFound');
      return;
    }
    this.companyId = Number(id);
    this.load();
  }

  load(): void {
    const id = this.companyId;
    if (id === null) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    this.closeChange();

    // Hồ sơ là thứ CHÍNH và tự tải độc lập.
    //
    // Trước đây màn này lấy hồ sơ từ `overview.company`; backend bỏ trường đó
    // thì cả màn trắng trơn mà HTTP vẫn 200. Giờ hai lệnh gọi rời nhau, và
    // overview chỉ là phần thêm.
    this.companyService.getById(id).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success && response.data) {
          this.company = response.data as CompanyDetail;
          this.loadOverview();
          this.loadHistories();
        } else {
          this.loadError = response.message || this.translate.instant('co.loadFailed');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.loadError = this.readError(error, 'co.loadFailed');
      }
    });
  }

  /** Số đếm tin. Hỏng thì chỉ ghi chú, không chặn phần còn lại. */
  private loadOverview(): void {
    const id = this.companyId;
    if (id === null) {
      return;
    }
    this.overviewError = '';

    this.companyService.getOverview(id).subscribe({
      next: (response: ResponseBackend) => {
        if (response.success && response.data) {
          const overview = response.data as CompanyOverview;
          this.postCount = overview.postCount ?? 0;
          this.postsByStatus = this.toPairs(overview.postsByStatus);
        } else {
          this.overviewError = this.translate.instant('co.overviewFailed');
        }
      },
      error: () => {
        this.postCount = null;
        this.postsByStatus = [];
        this.overviewError = this.translate.instant('co.overviewFailed');
      }
    });
  }

  private toPairs(map: Record<string, number> | null | undefined): {key: string; count: number}[] {
    if (!map || typeof map !== 'object') {
      return [];
    }
    return Object.entries(map)
      .filter(([, count]) => typeof count === 'number' && count > 0)
      .map(([key, count]) => ({key, count}));
  }

  /**
   * Lịch sử là phần phụ: hỏng thì vẫn hiện hồ sơ, chỉ ghi chú là không tải
   * được. Không cho nó làm sập cả màn hình.
   */
  private loadHistories(): void {
    const id = this.companyId;
    if (id === null) {
      return;
    }
    this.historyError = '';

    this.companyService.getVerificationHistories(id).subscribe({
      next: (response: ResponseBackend) => {
        this.histories = response.success && Array.isArray(response.data) ? response.data : [];
      },
      error: () => {
        this.histories = [];
        this.historyError = this.translate.instant('co.historyFailed');
      }
    });
  }

  private readError(error: HttpErrorResponse, fallbackKey: string): string {
    return detailLoadError(this.translate, error,
      {noPermission: 'co.noPermission', notFound: 'co.notFound'}, fallbackKey);
  }

  /* ---------- Đổi trạng thái xác minh ---------- */

  // Thu hồi xác minh không lấy lại được bằng một cú bấm, và đỏ ở cổng này là
  // sắc nhận diện chứ không phải cảnh báo — nên phải có bước hỏi lại bằng chữ,
  // kèm ghi chú bắt buộc để sau còn biết vì sao.
  openChange(): void {
    if (this.company?.verificationStatus !== 'VERIFIED' || this.sending) {
      return;
    }
    this.changing = true;
    this.note = '';
    this.noteError = '';
  }

  closeChange(): void {
    this.changing = false;
    this.note = '';
    this.noteError = '';
  }

  confirmChange(): void {
    const id = this.companyId;
    const company = this.company;
    if (id === null || company?.verificationStatus !== 'VERIFIED' || !this.changing || this.sending) {
      return;
    }

    this.noteError = '';

    // Backend khai note là bắt buộc, và đây là dấu vết duy nhất giải thích
    // quyết định nên cũng đáng bắt buộc ở phía này.
    if (!this.note.trim()) {
      this.noteError = this.translate.instant('co.errNote');
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('co.needLogin'));
      return;
    }

    this.sending = true;
    this.companyService.updateVerificationStatus(id, {
      expectedVersion: company.version,
      verificationStatus: 'REJECTED',
      note: this.note.trim()
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.toast.error(response.message || this.translate.instant('co.changeFailed'));
          return;
        }
        this.toast.success(this.translate.instant('co.changed'));
        // Tải lại: version đã tăng, và lịch sử có thêm một dòng.
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        if (error.status === 409) {
          const code = error.error?.code;
          const key = code === 'COMPANY_MODIFIED' ? 'co.conflict'
            : code === 'COMPANY_VERIFICATION_REQUEST_PENDING' ? 'co.pendingConflict'
            : 'co.revokeConflict';
          this.toast.error(this.translate.instant(key));
          this.load();
          return;
        }
        this.toast.error(this.readError(error, 'co.changeFailed'));
      }
    });
  }

  /* ---------- Hiển thị ---------- */

  /**
   * Nhãn cho một mã trạng thái trong `postsByStatus` / `applicationsByStatus`.
   *
   * Spec khai hai trường này là `object` không kèm danh sách khoá, nên không
   * chắc backend dùng đúng bộ mã mình đoán. `instant()` trả lại chính khoá khi
   * thiếu bản dịch, nên bắt trường hợp đó và hiện mã thô — thà đọc `DRAFT` còn
   * hơn đọc `co.postStatus.DRAFT`.
   */
  label(group: string, key: string): string {
    return labelOf(this.translate, group, key);
  }

  /**
   * Tiêu đề trang. `name` có thể null khi doanh nghiệp chưa điền hồ sơ, nên
   * lùi dần sang tên giao dịch rồi email chủ tài khoản.
   */
  /**
   * Hai chữ cái đầu của tên doanh nghiệp, hiện phía sau ô logo. appAuthSrc tự
   * ẩn thẻ <img> khi tải hỏng, nên thứ nằm sau nó mới là thứ người ta thấy —
   * và hai chữ cái thì trông như một quyết định, còn ô ảnh vỡ thì trông như
   * lỗi của ứng dụng.
   */
  get initials(): string {
    const parts = this.heading.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return '?';
    }
    const first = parts[0].charAt(0);
    const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + last).toUpperCase();
  }

  get heading(): string {
    const company = this.company;
    if (!company) {
      return this.translate.instant('co.detailTitle');
    }
    return company.name || company.tradeName || company.ownerEmail
      || this.translate.instant('co.noName');
  }

  get place(): string {
    return joinPlace(this.company?.address);
  }

  goList(): void {
    this.router.navigate(['/companies']);
  }

  reload(): void {
    this.load();
  }
}
