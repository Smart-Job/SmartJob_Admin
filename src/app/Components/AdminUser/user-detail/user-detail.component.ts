// Hồ sơ một tài khoản: /users/:id
//
// Gom bốn endpoint còn lại của khu người dùng vào một màn: chi tiết, tổng quan,
// lịch sử khoá/mở, và chính việc khoá/mở. Hồ sơ là thứ CHÍNH và tự tải độc
// lập; tổng quan với lịch sử là phần phụ, hỏng thì màn vẫn đọc được.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  AdminUserDetail,
  LOCK_REASONS,
  POST_STATUS_ORDER,
  StatusReasonCode,
  UNLOCK_REASONS,
  USER_HISTORY_PAGE_SIZE,
  UserOverview,
  UserStatusEvent,
  accountTone,
  eventKind
} from '../../../Models/adminUser';
import {PagedItems, ResponseBackend} from '../../../Models/response';
import {AdminUserService} from '../../../Services/adminUserService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';
import {ComboOption, ComboOptionCache, ComboboxComponent} from '../../Share/combobox/combobox.component';

@Component({
  selector: 'app-user-detail',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, RouterLink, TranslateModule, MenuComponent, ComboboxComponent],
  templateUrl: './user-detail.component.html',
  styleUrl: './user-detail.component.scss'
})
export class UserDetailComponent implements OnInit {
  readonly tone = accountTone;
  readonly kindOf = eventKind;

  userId: number | null = null;
  user: AdminUserDetail | null = null;

  overview: UserOverview | null = null;
  overviewError: string = '';

  histories: UserStatusEvent[] = [];
  historyError: string = '';
  historyPage: number = 0;
  historyPages: number = 0;
  historyTotal: number = 0;

  loading: boolean = false;
  loadError: string = '';

  /** Thao tác đang chờ xác nhận: khoá hay mở. */
  pending: 'lock' | 'unlock' | null = null;
  reasonCode: StatusReasonCode | '' = '';
  reasonError: string = '';
  sending: boolean = false;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  adminUserService: AdminUserService = new AdminUserService(this.http);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id || Number.isNaN(Number(id))) {
      this.loadError = this.translate.instant('usr.notFound');
      return;
    }
    this.userId = Number(id);
    this.load();
  }

  load(): void {
    const id = this.userId;
    if (id === null) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    this.closeAsk();

    this.adminUserService.getById(id).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success && response.data) {
          this.user = response.data as AdminUserDetail;
          this.loadOverview();
          this.loadHistories(0);
        } else {
          this.loadError = response.message || this.translate.instant('usr.loadFailed');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.loadError = this.readError(error);
      }
    });
  }

  /**
   * Tổng quan — CHỈ gọi cho tài khoản doanh nghiệp.
   *
   * Endpoint chạy cho cả ba loại nhưng nội dung chỉ nói về doanh nghiệp: với
   * ADMIN và JOB_SEEKER thì mọi trường công ty đều null và employerPostCount
   * luôn 0. Gọi để rồi không hiện gì là tốn một lượt mạng không lý do.
   */
  private loadOverview(): void {
    const id = this.userId;
    if (id === null || this.user?.role !== 'EMPLOYER') {
      this.overview = null;
      return;
    }
    this.overviewError = '';

    this.adminUserService.getOverview(id).subscribe({
      next: (response: ResponseBackend) => {
        this.overview = response.success && response.data
          ? response.data as UserOverview
          : null;
      },
      error: () => {
        this.overview = null;
        this.overviewError = this.translate.instant('usr.overviewFailed');
      }
    });
  }

  loadHistories(page: number): void {
    const id = this.userId;
    if (id === null) {
      return;
    }
    this.historyError = '';

    this.adminUserService.getStatusHistories(id, page, USER_HISTORY_PAGE_SIZE).subscribe({
      next: (response: ResponseBackend) => {
        if (!response.success) {
          this.historyError = response.message || this.translate.instant('usr.historyFailed');
          return;
        }
        // Có phân trang, không phải mảng phẳng — khác lịch sử xác minh doanh nghiệp.
        const paged = (response.data ?? {}) as Partial<PagedItems<UserStatusEvent>>;
        this.histories = Array.isArray(paged.items) ? paged.items : [];
        this.historyPages = paged.totalPages ?? 0;
        this.historyTotal = paged.totalItems ?? 0;
        this.historyPage = paged.page ?? page;
      },
      error: () => {
        this.histories = [];
        this.historyPages = 0;
        this.historyTotal = 0;
        this.historyError = this.translate.instant('usr.historyFailed');
      }
    });
  }

  goHistoryPage(step: number): void {
    const next = this.historyPage + step;
    if (next < 0 || (this.historyPages && next >= this.historyPages)) {
      return;
    }
    this.loadHistories(next);
  }

  private readError(error: HttpErrorResponse): string {
    if (error.status === 403) {
      // Thông điệp 403 của cổng này nói rõ nguyên nhân (thiếu
      // APP_ADMIN_SUPER_ROLE_ID) nên giữ nguyên lời backend thì hữu ích hơn.
      return error.error?.message || this.translate.instant('usr.noPermission');
    }
    if (error.status === 404) {
      return this.translate.instant('usr.notFound');
    }
    if (error.status === 0) {
      return this.translate.instant('common.networkError');
    }
    return error.error?.message ?? this.translate.instant('usr.loadFailed');
  }

  /* ---------- Khoá và mở khoá ---------- */

  /** Bốn lý do đúng chiều thao tác đang chờ. Xem ghi chú ở LOCK_REASONS. */
  get reasons(): StatusReasonCode[] {
    return this.pending === 'lock' ? LOCK_REASONS : UNLOCK_REASONS;
  }

  private reasonCache = new ComboOptionCache();

  /** Lựa chọn của ô lý do: dòng "chọn lý do" (giá trị '') rồi tới các lý do. */
  get reasonOptions(): ComboOption[] {
    return this.reasonCache.get([
      {value: '', label: this.translate.instant('usr.reasonPick')},
      ...this.reasons.map(code => ({value: code, label: this.translate.instant('usr.reason.' + code)}))
    ]);
  }

  /** Không cho tự khoá tài khoản mình đang dùng — khoá xong là mất cổng vào. */
  get isSelf(): boolean {
    return !!this.user && this.user.id === this.tokenService.getUser()?.id;
  }

  ask(kind: 'lock' | 'unlock'): void {
    this.pending = kind;
    this.reasonCode = '';
    this.reasonError = '';
  }

  closeAsk(): void {
    this.pending = null;
    this.reasonCode = '';
    this.reasonError = '';
  }

  confirm(): void {
    const user = this.user;
    const kind = this.pending;
    if (!user || !kind || this.sending) {
      return;
    }
    if (!this.reasonCode) {
      this.reasonError = this.translate.instant('usr.reasonRequired');
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('usr.needLogin'));
      return;
    }

    this.sending = true;

    this.adminUserService.setStatus(user.id, {
      // `active` là trạng thái MUỐN CÓ, không phải thao tác.
      active: kind === 'unlock',
      expectedVersion: user.version,
      reasonCode: this.reasonCode
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.toast.error(response.message || this.translate.instant('usr.sendFailed'));
          return;
        }
        this.toast.success(this.translate.instant(
          kind === 'lock' ? 'usr.locked' : 'usr.unlocked'));
        // Tải lại thay vì sửa tại chỗ: version, status và lịch sử đều đổi.
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        if (error.status === 409) {
          this.toast.error(this.translate.instant('usr.conflict'));
          this.load();
          return;
        }
        this.toast.error(this.readError(error));
      }
    });
  }

  /* ---------- Hiển thị ---------- */

  get title(): string {
    return this.user?.fullName?.trim() || this.user?.email || '';
  }

  /** Số tin theo trạng thái, thứ tự cố định để con số không nhảy chỗ. */
  get postRows(): { key: string; count: number }[] {
    const tally = this.overview?.postsByStatus;
    if (!tally) {
      return [];
    }
    const extra = Object.keys(tally).filter(key => !POST_STATUS_ORDER.includes(key));
    return [...POST_STATUS_ORDER, ...extra]
      .filter(key => key in tally)
      .map(key => ({key, count: tally[key] ?? 0}));
  }

  /**
   * Nhãn cho một mã trạng thái trong `postsByStatus`.
   *
   * Spec khai trường này là `object` không kèm danh sách khoá, nên không chắc
   * backend dùng đúng bộ mã mình đoán. `instant()` trả lại chính khoá khi thiếu
   * bản dịch, nên bắt trường hợp đó và hiện mã thô — thà đọc `DRAFT` còn hơn
   * đọc `pm.postStatus.DRAFT`.
   */
  label(group: string, key: string): string {
    const full = group + '.' + key;
    const text = this.translate.instant(full);
    return text === full ? key : text;
  }

  /**
   * Lý do của một lần đổi nằm ở `afterState.reasonCode`, KHÔNG ở `reason`:
   * trường `reason` ngoài cùng là null trong mọi dòng dữ liệu thật.
   */
  reasonOf(event: UserStatusEvent): string {
    return event.afterState?.reasonCode ?? '';
  }

  goList(): void {
    this.router.navigate(['/users']);
  }

  openCompany(): void {
    if (this.user?.companyId) {
      this.router.navigate(['/companies', this.user.companyId]);
    }
  }

  reload(): void {
    this.load();
  }
}
