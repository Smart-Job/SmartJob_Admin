// Đơn thanh toán: /payment-orders
//
// Bộ lọc `reviewRequired` là việc cần làm, khác các bộ lọc còn lại chỉ để tra
// cứu: nó lọc ra những đơn backend tự đánh dấu là cần người xem lại.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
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

@Component({
  selector: 'app-order-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslateModule, MenuComponent],
  templateUrl: './order-list.component.html',
  styleUrl: './order-list.component.scss'
})
export class OrderListComponent implements OnInit {
  readonly statuses = ORDER_STATUSES;
  readonly gateways = GATEWAYS;
  readonly tone = orderTone;

  items: PaymentOrder[] = [];

  status: OrderStatus | '' = '';
  gateway: Gateway | '' = '';
  reviewRequired: boolean | null = null;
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

  constructor(private http: HttpClient,
              private translate: TranslateService) {
  }

  paymentService: PaymentService = new PaymentService(this.http);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    // Khoảng ngược thì backend trả 400; dòng nhắc dưới ô ngày đã nói lý do.
    if (this.rangeReversed) {
      return;
    }
    this.loading = true;
    this.loadError = '';

    this.paymentService.searchOrders({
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
    this.onSearch();
  }

  get hasFilter(): boolean {
    return this.status !== '' || this.gateway !== '' || this.reviewRequired !== null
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
