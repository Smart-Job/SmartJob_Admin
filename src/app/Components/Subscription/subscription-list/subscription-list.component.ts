// Đăng ký gói của các doanh nghiệp: /subscriptions
//
// Bộ lọc `expiringWithinDays` là thứ đáng chú ý nhất ở đây: nó trả lời câu
// "ai sắp hết hạn", tức là việc cần làm, khác hẳn ba bộ lọc còn lại chỉ để tra
// cứu. Nên nó được bày thành mấy mốc sẵn chứ không bắt gõ số.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {isReversedRange, rangeFromIso, rangeToExclusiveIso} from '../../../Models/dateRange';
import {PagedItems, ResponseBackend} from '../../../Models/response';
import {
  CompanySubscription,
  SUBSCRIPTION_PAGE_SIZE,
  SUBSCRIPTION_STATUSES,
  SubscriptionPlan,
  SubscriptionStatus,
  subscriptionTone
} from '../../../Models/subscription';
import {readPayError} from '../../../Services/payApiError';
import {SubscriptionService} from '../../../Services/subscriptionService';
import {DateRangeComponent} from '../../Share/date-range/date-range.component';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

@Component({
  selector: 'app-subscription-list',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, RouterLink, TranslateModule, MenuComponent, DateRangeComponent],
  templateUrl: './subscription-list.component.html',
  styleUrl: './subscription-list.component.scss'
})
export class SubscriptionListComponent implements OnInit {
  readonly statuses = SUBSCRIPTION_STATUSES;
  readonly tone = subscriptionTone;
  /** Mốc "sắp hết hạn trong N ngày" bày sẵn. */
  readonly expiryBuckets = [7, 30, 90];

  items: CompanySubscription[] = [];
  /** Để dựng danh sách mã gói cho bộ lọc; hỏng thì bỏ bộ lọc đó, không chặn màn. */
  plans: SubscriptionPlan[] = [];

  status: SubscriptionStatus | '' = '';
  planCode: string = '';
  expiringWithinDays: number | null = null;
  companyIdText: string = '';
  // Khoảng ngày TẠO đăng ký (createdAt), giữ 'yyyy-MM-dd' của ô nhập; đổi sang
  // mốc ISO (To LOẠI TRỪ) lúc gửi. Khác hẳn "sắp hết hạn", vốn nhìn vào endsAt.
  createdFrom: string = '';
  createdTo: string = '';

  page: number = 0;
  size: number = SUBSCRIPTION_PAGE_SIZE;
  totalPages: number = 0;
  totalItems: number = 0;

  loading: boolean = false;
  loadError: string = '';

  constructor(private http: HttpClient,
              private translate: TranslateService) {
  }

  subscriptionService: SubscriptionService = new SubscriptionService(this.http);

  ngOnInit(): void {
    this.loadPlans();
    this.load();
  }

  /** Phần phụ: chỉ để có danh sách mã gói lọc theo. */
  private loadPlans(): void {
    this.subscriptionService.plans().subscribe({
      next: (response: ResponseBackend) => {
        this.plans = response.success && Array.isArray(response.data) ? response.data : [];
      },
      error: () => {
        this.plans = [];
      }
    });
  }

  load(): void {
    // Khoảng ngược thì backend trả 400; chặn ở đây, dòng nhắc dưới ô ngày nói lý do.
    if (this.rangeReversed) {
      return;
    }
    this.loading = true;
    this.loadError = '';

    this.subscriptionService.search({
      page: this.page,
      size: this.size,
      status: this.status || undefined,
      planCode: this.planCode || undefined,
      expiringWithinDays: this.expiringWithinDays ?? undefined,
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
        // Vỏ PagedItems, không phải vỏ Spring Page.
        const paged = (response.data ?? {}) as Partial<PagedItems<CompanySubscription>>;
        this.items = Array.isArray(paged.items) ? paged.items : [];
        this.totalPages = paged.totalPages ?? 0;
        this.totalItems = paged.totalItems ?? 0;
        this.page = paged.page ?? 0;
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.items = [];
        this.totalPages = 0;
        this.totalItems = 0;
        this.loadError = readPayError(error, this.translate, 'pay.loadFailed');
      }
    });
  }

  private fail(message?: string): void {
    this.items = [];
    this.totalPages = 0;
    this.totalItems = 0;
    this.loadError = message || this.translate.instant('pay.loadFailed');
  }

  /* ---------- Bộ lọc ---------- */

  /** Ô số doanh nghiệp người dùng gõ tay, nên số rác phải bỏ qua. */
  get companyId(): number | null {
    const value = Number(this.companyIdText.trim());
    return this.companyIdText.trim() !== '' && Number.isInteger(value) && value > 0
      ? value : null;
  }

  setStatus(value: SubscriptionStatus | ''): void {
    if (this.status === value) {
      return;
    }
    this.status = value;
    this.onSearch();
  }

  setPlan(value: string): void {
    if (this.planCode === value) {
      return;
    }
    this.planCode = value;
    this.onSearch();
  }

  setExpiring(value: number | null): void {
    if (this.expiringWithinDays === value) {
      return;
    }
    this.expiringWithinDays = value;
    this.onSearch();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  onClearFilters(): void {
    this.status = '';
    this.planCode = '';
    this.expiringWithinDays = null;
    this.companyIdText = '';
    this.createdFrom = '';
    this.createdTo = '';
    this.onSearch();
  }

  get hasFilter(): boolean {
    return this.status !== '' || this.planCode !== ''
      || this.expiringWithinDays !== null || this.companyIdText.trim() !== ''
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

  /** Tên doanh nghiệp có thể null — lùi về số hiệu thay vì để ô trống. */
  companyOf(item: CompanySubscription): string {
    return item.companyName?.trim()
      || this.translate.instant('pay.companyNo', {id: item.companyId});
  }

  /**
   * Còn bao nhiêu ngày tới hạn. Số âm nghĩa là đã quá hạn mà trạng thái vẫn
   * ACTIVE — chính là một trong năm phép đối soát của backend.
   */
  daysLeft(item: CompanySubscription): number | null {
    if (!item.endsAt) {
      return null;
    }
    const end = new Date(item.endsAt).getTime();
    if (Number.isNaN(end)) {
      return null;
    }
    return Math.ceil((end - Date.now()) / 86400000);
  }

  /** Đang ACTIVE mà đã quá ngày hết hạn: lệch dữ liệu, đáng nêu ra tại hàng. */
  isStale(item: CompanySubscription): boolean {
    const left = this.daysLeft(item);
    return item.status === 'ACTIVE' && left !== null && left < 0;
  }
}
