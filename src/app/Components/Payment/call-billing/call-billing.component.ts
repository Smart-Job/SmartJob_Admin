// Phút gọi theo buổi phỏng vấn: /call-billings
//
// Đây là khu chữa cháy: khi đồng bộ với VideoSDK liên tục hỏng thì phút gọi
// không tự chốt được, và quyết toán tay ở đây dùng thời lượng gọi hiện tại để
// chốt. Vì vậy `lastError` và `settleAttempts` được bày ngay tại hàng — chúng
// là lý do người ta mở màn này ra.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  CALL_BILLING_STATUSES,
  CallBilling,
  CallBillingStatus,
  PAYMENT_PAGE_SIZE,
  billingTone,
  canSettle
} from '../../../Models/payment';
import {isReversedRange, rangeFromIso, rangeToExclusiveIso} from '../../../Models/dateRange';
import {PagedItems, ResponseBackend} from '../../../Models/response';
import {readPayError} from '../../../Services/payApiError';
import {PaymentService} from '../../../Services/paymentService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {DateRangeComponent} from '../../Share/date-range/date-range.component';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

@Component({
  selector: 'app-call-billing',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, TranslateModule, MenuComponent, DateRangeComponent],
  templateUrl: './call-billing.component.html',
  styleUrl: './call-billing.component.scss'
})
export class CallBillingComponent implements OnInit {
  readonly statuses = CALL_BILLING_STATUSES;
  readonly tone = billingTone;
  readonly canSettle = canSettle;

  items: CallBilling[] = [];

  status: CallBillingStatus | '' = '';
  shortfallOnly: boolean | null = null;
  companyIdText: string = '';
  // Khoảng ngày TẠO bản ghi phút gọi, giữ 'yyyy-MM-dd' của ô nhập; đổi sang mốc
  // ISO (To LOẠI TRỪ) lúc gửi — để khoanh "các buổi hỏng tuần trước" mà quyết toán.
  createdFrom: string = '';
  createdTo: string = '';

  page: number = 0;
  size: number = PAYMENT_PAGE_SIZE;
  totalPages: number = 0;
  totalItems: number = 0;

  loading: boolean = false;
  loadError: string = '';

  /** Buổi gọi đang hỏi lại, theo `interviewId`. */
  pendingInterview: number | null = null;
  sending: boolean = false;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  paymentService: PaymentService = new PaymentService(this.http);

  ngOnInit(): void {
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

    this.paymentService.searchCallBillings({
      page: this.page,
      size: this.size,
      status: this.status || undefined,
      shortfallOnly: this.shortfallOnly ?? undefined,
      companyId: this.companyId ?? undefined,
      createdFrom: rangeFromIso(this.createdFrom),
      createdTo: rangeToExclusiveIso(this.createdTo)
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (!response.success) {
          this.fail(response.message);
          return;
        }
        const paged = (response.data ?? {}) as Partial<PagedItems<CallBilling>>;
        this.items = Array.isArray(paged.items) ? paged.items : [];
        this.totalPages = paged.totalPages ?? 0;
        this.totalItems = paged.totalItems ?? 0;
        this.page = paged.page ?? 0;
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.fail(undefined, error);
      }
    });
  }

  private fail(message?: string, error?: HttpErrorResponse): void {
    this.items = [];
    this.totalPages = 0;
    this.totalItems = 0;
    this.loadError = error
      ? readPayError(error, this.translate, 'pay.loadFailed')
      : (message || this.translate.instant('pay.loadFailed'));
  }

  /* ---------- Quyết toán tay ---------- */

  ask(billing: CallBilling): void {
    this.pendingInterview = billing.interviewId;
  }

  closeAsk(): void {
    this.pendingInterview = null;
  }

  confirmSettle(billing: CallBilling): void {
    if (this.pendingInterview !== billing.interviewId || this.sending) {
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('pay.needLogin'));
      return;
    }

    this.sending = true;

    // Đường dẫn nhận `interviewId`, KHÔNG phải `id` của bản ghi phút gọi.
    this.paymentService.settleCallBilling(billing.interviewId).subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.toast.error(response.message || this.translate.instant('pay.settleFailed'));
          return;
        }
        this.toast.success(this.translate.instant('pay.settleDone'));
        // Tải lại cả trang: trạng thái đổi nên bộ lọc đang bật có thể khiến
        // dòng đó rời khỏi danh sách.
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        this.closeAsk();
        this.toast.error(readPayError(error, this.translate, 'pay.settleFailed'));
      }
    });
  }

  /* ---------- Bộ lọc ---------- */

  get companyId(): number | null {
    const value = Number(this.companyIdText.trim());
    return this.companyIdText.trim() !== '' && Number.isInteger(value) && value > 0
      ? value : null;
  }

  setStatus(value: CallBillingStatus | ''): void {
    if (this.status === value) {
      return;
    }
    this.status = value;
    this.onSearch();
  }

  setShortfall(value: boolean | null): void {
    if (this.shortfallOnly === value) {
      return;
    }
    this.shortfallOnly = value;
    this.onSearch();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  onClearFilters(): void {
    this.status = '';
    this.shortfallOnly = null;
    this.companyIdText = '';
    this.createdFrom = '';
    this.createdTo = '';
    this.onSearch();
  }

  get hasFilter(): boolean {
    return this.status !== '' || this.shortfallOnly !== null
      || this.companyIdText.trim() !== ''
      || this.createdFrom !== '' || this.createdTo !== '';
  }

  get rangeReversed(): boolean {
    return isReversedRange(this.createdFrom, this.createdTo);
  }

  /* ---------- Hiển thị ---------- */

  goPage(step: number): void {
    const next = this.page + step;
    if (next < 0 || (this.totalPages && next >= this.totalPages)) {
      return;
    }
    this.page = next;
    this.load();
  }

  /**
   * Phút tính tiền. `billedSeconds` và `billedMinutes` là HAI trường khác
   * nhau; ưu tiên số phút, lùi về giây chia 60 khi backend chỉ trả giây.
   */
  minutesOf(billing: CallBilling): number | null {
    if (billing.billedMinutes !== null && billing.billedMinutes !== undefined) {
      return billing.billedMinutes;
    }
    if (billing.billedSeconds !== null && billing.billedSeconds !== undefined) {
      return Math.ceil(billing.billedSeconds / 60);
    }
    return null;
  }

  openCompany(companyId: number): void {
    this.router.navigate(['/subscriptions/companies', companyId]);
  }
}
