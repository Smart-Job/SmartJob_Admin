// Đơn thanh toán: /payment-orders
//
// Bộ lọc `reviewRequired` là việc cần làm, khác các bộ lọc còn lại chỉ để tra
// cứu: nó lọc ra những đơn backend tự đánh dấu là cần người xem lại.
//
// `?needsAttention=true` là đường vào từ ô "đơn cần xử lý" của trang tổng
// quan. Hàng đó RỘNG hơn `reviewRequired`: gồm cả đơn đã SUCCESS mua gói mà
// chưa sinh đăng ký — nên là một bộ lọc riêng, sống trên địa chỉ.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnDestroy, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DatePickerComponent} from '../../Share/date-picker/date-picker.component';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {Subscription} from 'rxjs';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  GATEWAYS,
  Gateway,
  ORDER_STATUSES,
  OrderStatus,
  PAYMENT_PAGE_SIZE,
  PaymentOrder,
  orderTone
} from '../../../Models/payment';
import {dayEndIso, dayStartIso, isReversedRange} from '../../../Models/dateRange';
import {PagedItems, ResponseBackend} from '../../../Models/response';
import {readPayError} from '../../../Services/payApiError';
import {PaymentService} from '../../../Services/paymentService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

@Component({
  selector: 'app-order-list',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, RouterLink, TranslateModule, MenuComponent, DatePickerComponent],
  templateUrl: './order-list.component.html',
  styleUrl: './order-list.component.scss'
})
export class OrderListComponent implements OnInit, OnDestroy {
  readonly statuses = ORDER_STATUSES;
  readonly gateways = GATEWAYS;
  readonly tone = orderTone;

  items: PaymentOrder[] = [];

  status: OrderStatus | '' = '';
  gateway: Gateway | '' = '';
  reviewRequired: boolean | null = null;
  /** Hàng việc tồn của trang tổng quan. Đọc từ địa chỉ, bật/tắt cũng qua địa chỉ. */
  needsAttention: boolean = false;
  code: string = '';
  from: string = '';
  to: string = '';
  /**
   * Ô số doanh nghiệp, gõ tay — cùng kiểu với màn phút gọi và màn đăng ký gói
   * của khu này. Cổng chưa có ô chọn doanh nghiệp nào để dùng lại, và số hiệu
   * thì đọc được ngay trên hàng ("Doanh nghiệp #12") khi tên còn trống.
   */
  companyIdText: string = '';

  page: number = 0;
  size: number = PAYMENT_PAGE_SIZE;
  totalPages: number = 0;
  totalItems: number = 0;

  loading: boolean = false;
  loadError: string = '';

  /** Kết quả về muộn của lần tải trước (đổi bộ lọc nhanh) thì bỏ. */
  private loadToken: number = 0;
  private querySub: Subscription | null = null;

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService) {
  }

  paymentService: PaymentService = new PaymentService(this.http);

  ngOnInit(): void {
    // Theo dõi chứ không đọc ảnh chụp: đổi tham số trên cùng đường dẫn thì
    // Angular dùng lại component. Lượt phát đầu chạy ngay = lần tải đầu.
    this.querySub = this.route.queryParamMap.subscribe(query => {
      this.needsAttention = query.get('needsAttention') === 'true';
      this.page = 0;
      this.load();
    });
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
    this.loadToken += 1;
  }

  load(): void {
    // Khoảng ngược thì backend trả 400; dòng nhắc dưới ô ngày đã nói lý do.
    if (this.rangeReversed) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    const token = ++this.loadToken;

    this.paymentService.searchOrders({
      // Chỉ gửi khi bật: `false` không có nghĩa gì hơn "không lọc".
      needsAttention: this.needsAttention || undefined,
      page: this.page,
      size: this.size,
      status: this.status || undefined,
      gateway: this.gateway || undefined,
      reviewRequired: this.reviewRequired ?? undefined,
      code: this.code.trim() || undefined,
      // Ô ngày trả 'yyyy-MM-dd'. Đổi theo giờ địa phương, và `to` là 00:00 của
      // ngày hôm sau vì backend so `createdAt < to` — trước đây nối cứng
      // 'T23:59:59Z' nên lệch 7 tiếng và rơi mất giây cuối ngày.
      from: dayStartIso(this.from),
      to: dayEndIso(this.to),
      companyId: this.companyId ?? undefined
    }).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.loadToken) {
          return;
        }
        this.loading = false;
        if (!response.success) {
          this.fail(response.message);
          return;
        }
        const paged = (response.data ?? {}) as Partial<PagedItems<PaymentOrder>>;
        this.items = Array.isArray(paged.items) ? paged.items : [];
        this.totalPages = paged.totalPages ?? 0;
        this.totalItems = paged.totalItems ?? 0;
        this.page = paged.page ?? 0;
      },
      error: (error: HttpErrorResponse) => {
        if (token !== this.loadToken) {
          return;
        }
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

  /* ---------- Bộ lọc ---------- */

  /** Ô số doanh nghiệp người dùng gõ tay, nên số rác phải bỏ qua. */
  get companyId(): number | null {
    const value = Number(this.companyIdText.trim());
    return this.companyIdText.trim() !== '' && Number.isInteger(value) && value > 0
      ? value : null;
  }

  get rangeReversed(): boolean {
    return isReversedRange(this.from, this.to);
  }

  setStatus(value: OrderStatus | ''): void {
    if (this.status === value) {
      return;
    }
    this.status = value;
    this.onSearch();
  }

  setGateway(value: Gateway | ''): void {
    if (this.gateway === value) {
      return;
    }
    this.gateway = value;
    this.onSearch();
  }

  setReview(value: boolean | null): void {
    if (this.reviewRequired === value) {
      return;
    }
    this.reviewRequired = value;
    this.onSearch();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  onClearFilters(): void {
    this.status = '';
    this.gateway = '';
    this.reviewRequired = null;
    this.code = '';
    this.from = '';
    this.to = '';
    this.companyIdText = '';
    if (this.needsAttention) {
      // Đổi địa chỉ là đủ: lượt phát của queryParamMap sẽ tải lại.
      this.setNeedsAttention(false);
      return;
    }
    this.onSearch();
  }

  /** Bật/tắt hàng việc tồn qua địa chỉ, để link dán đi đâu cũng mở đúng danh sách. */
  setNeedsAttention(value: boolean): void {
    this.router.navigate([], {
      relativeTo: this.route, queryParams: {needsAttention: value ? 'true' : null},
      queryParamsHandling: 'merge', replaceUrl: true
    });
  }

  get hasFilter(): boolean {
    return this.needsAttention
      || this.status !== '' || this.gateway !== '' || this.reviewRequired !== null
      || this.code.trim() !== '' || this.from !== '' || this.to !== ''
      || this.companyIdText.trim() !== '';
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

  companyOf(order: PaymentOrder): string {
    return order.companyName?.trim()
      || this.translate.instant('pay.companyNo', {id: order.companyId});
  }

  /**
   * Có giảm hoặc có trừ tiền gói cũ thì mới đáng bày ra: ba số tiền trên mọi
   * hàng làm chìm con số duy nhất quan trọng, là số khách phải trả.
   */
  hasBreakdown(order: PaymentOrder): boolean {
    return !!order.discountAmount || !!order.creditAmount;
  }
}
