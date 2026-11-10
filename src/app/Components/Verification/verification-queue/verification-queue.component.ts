// Hàng đợi xác minh doanh nghiệp: lọc theo trạng thái, duyệt hoặc từ chối
// ngay trong hàng, có một bước hỏi lại trước khi gửi.
//
// `?status=PENDING|APPROVED|REJECTED` trên địa chỉ chọn sẵn trạng thái — đường
// vào từ ô "hồ sơ chờ xác minh" của trang tổng quan.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {isReversedRange, rangeFromIso, rangeToExclusiveIso} from '../../../Models/dateRange';
import {PagedItems, ResponseBackend} from '../../../Models/response';
import {
  VERIFICATION_PAGE_SIZE,
  VERIFICATION_STATUSES,
  VerificationRequest,
  VerificationStatus,
  statusTone
} from '../../../Models/verification';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {VerificationService} from '../../../Services/verificationService';
import {DateRangeComponent} from '../../Share/date-range/date-range.component';
import {DocViewComponent} from '../../Share/doc-view/doc-view.component';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

/** Việc đang hỏi lại trên một hàng. */
type Pending = {id: number; kind: 'approve' | 'reject'};

@Component({
  selector: 'app-verification-queue',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent,
    DocViewComponent, DateRangeComponent],
  templateUrl: './verification-queue.component.html',
  styleUrl: './verification-queue.component.scss'
})
export class VerificationQueueComponent implements OnInit {
  readonly statuses = VERIFICATION_STATUSES;
  readonly tone = statusTone;

  items: VerificationRequest[] = [];

  // Backend mặc định PENDING, và đó cũng là việc cần làm nên để nguyên.
  status: VerificationStatus = 'PENDING';
  keyword: string = '';
  // Khoảng ngày NỘP hồ sơ, giữ 'yyyy-MM-dd' của ô nhập; đổi sang mốc ISO (To
  // LOẠI TRỪ) lúc gửi. Lọc theo ngày nộp chứ không theo ngày tạo công ty: hàng
  // đợi xếp theo submittedAt, và câu hỏi của người duyệt là "hồ sơ nộp tuần này".
  submittedFrom: string = '';
  submittedTo: string = '';

  page: number = 0;
  size: number = VERIFICATION_PAGE_SIZE;
  totalPages: number = 0;
  totalItems: number = 0;

  loading: boolean = false;
  loadError: string = '';

  /** Hàng đang mở khung hỏi lại, và việc sắp làm. */
  pending: Pending | null = null;
  /** Lý do từ chối — backend đòi trường này khi reject. */
  reason: string = '';
  note: string = '';
  reasonError: string = '';

  sending: boolean = false;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  verificationService: VerificationService = new VerificationService(this.http);

  ngOnInit(): void {
    // Đọc ảnh chụp một lần, cùng cách màn tin đọc `?companyId=`: màn này không
    // ghi trạng thái ngược lên địa chỉ nên không có gì đổi dưới chân nó. Giá
    // trị lạ (người dùng sửa tay) thì bỏ, giữ mặc định PENDING.
    const status = this.route.snapshot.queryParamMap.get('status') as VerificationStatus | null;
    if (status && this.statuses.includes(status)) {
      this.status = status;
    }
    this.load();
  }

  load(): void {
    // Khoảng ngược thì backend trả 400; chặn ở đây, dòng nhắc dưới ô ngày nói lý do.
    if (this.rangeReversed) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    this.closeAsk();

    this.verificationService.search({
      status: this.status,
      keyword: this.keyword.trim(),
      submittedFrom: rangeFromIso(this.submittedFrom),
      submittedTo: rangeToExclusiveIso(this.submittedTo),
      page: this.page,
      size: this.size
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success) {
          const paged = (response.data ?? {}) as Partial<PagedItems<VerificationRequest>>;
          this.items = Array.isArray(paged.items) ? paged.items : [];
          this.totalPages = paged.totalPages ?? 0;
          this.totalItems = paged.totalItems ?? 0;
          this.page = paged.page ?? 0;
        } else {
          this.fail(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.fail(error.error?.message, error);
      }
    });
  }

  private fail(message?: string, httpError?: HttpErrorResponse): void {
    this.items = [];
    this.totalPages = 0;
    this.totalItems = 0;

    if (httpError?.status === 403) {
      this.loadError = this.translate.instant('vrf.noPermission');
    } else if (httpError?.status === 0) {
      this.loadError = this.translate.instant('common.networkError');
    } else {
      this.loadError = message || this.translate.instant('vrf.loadFailed');
    }
  }

  /* ---------- Lọc, phân trang ---------- */

  setStatus(value: VerificationStatus): void {
    if (this.status === value) {
      return;
    }
    this.status = value;
    this.page = 0;
    this.load();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  goPage(step: number): void {
    const next = this.page + step;
    if (next < 0 || (this.totalPages && next >= this.totalPages)) {
      return;
    }
    this.page = next;
    this.load();
  }

  /* ---------- Hỏi lại trước khi gửi ---------- */

  // Đỏ ở cổng này là sắc nhận diện chứ không phải cảnh báo, nên việc không lấy
  // lại được phải tự phân biệt bằng CHỮ và một bước hỏi lại — không trông chờ
  // vào màu (xem DESIGN.md, Luật Đỏ Không Phải Cảnh Báo).
  ask(item: VerificationRequest, kind: 'approve' | 'reject'): void {
    this.pending = {id: item.id, kind};
    this.reason = '';
    this.note = '';
    this.reasonError = '';
  }

  closeAsk(): void {
    this.pending = null;
    this.reason = '';
    this.note = '';
    this.reasonError = '';
  }

  isAsking(item: VerificationRequest, kind: 'approve' | 'reject'): boolean {
    return this.pending?.id === item.id && this.pending?.kind === kind;
  }

  /** Hàng này đang mở khung hỏi lại, bất kể hỏi việc gì. */
  isAskingAny(item: VerificationRequest): boolean {
    return this.pending?.id === item.id;
  }

  confirm(item: VerificationRequest): void {
    const kind = this.pending?.kind;
    if (!kind || this.sending) {
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('vrf.needLogin'));
      return;
    }
    if (kind === 'reject' && !this.reason.trim()) {
      this.reasonError = this.translate.instant('vrf.reasonRequired');
      return;
    }

    this.sending = true;
    const note = this.note.trim();

    const call = kind === 'approve'
      ? this.verificationService.approve(item.id, item.version, note)
      : this.verificationService.reject(item.id, item.version, this.reason.trim(), note);

    call.subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.toast.error(response.message || this.translate.instant('vrf.sendFailed'));
          return;
        }
        this.toast.success(this.translate.instant(
          kind === 'approve' ? 'vrf.approved' : 'vrf.rejected'));
        // Tải lại thay vì sửa tại chỗ: yêu cầu vừa xử lý không còn thuộc bộ
        // lọc đang xem, và totalItems cũng đổi theo.
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        if (error.status === 409) {
          this.toast.error(this.translate.instant('vrf.conflict'));
          this.load();
          return;
        }
        this.toast.error(error.error?.message
          ?? this.translate.instant(error.status === 403 ? 'vrf.noPermission' : 'vrf.sendFailed'));
      }
    });
  }

  get hasKeyword(): boolean {
    return this.keyword.trim() !== '';
  }

  get hasRange(): boolean {
    return this.submittedFrom !== '' || this.submittedTo !== '';
  }

  get rangeReversed(): boolean {
    return isReversedRange(this.submittedFrom, this.submittedTo);
  }

  /** Bước tiếp của màn rỗng vì khoảng ngày: bỏ khoảng ngày, giữ trạng thái và từ khoá. */
  clearRange(): void {
    this.submittedFrom = '';
    this.submittedTo = '';
    this.onSearch();
  }

  /** Bước tiếp của màn rỗng vì từ khoá: bỏ từ khoá, giữ trạng thái đang chọn. */
  clearKeyword(): void {
    this.keyword = '';
    this.onSearch();
  }
}
