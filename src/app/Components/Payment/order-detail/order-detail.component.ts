// Chi tiết một đơn thanh toán: /payment-orders/:code
//
// Tra theo MÃ đơn, không phải id — đường dẫn của backend nhận `code`.
//
// Màn này là chỗ duy nhất thấy được `gatewayLogs`: nhật ký thô của từng lần
// cổng thanh toán nói chuyện với hệ thống. Khi một đơn kẹt thì đây là thứ duy
// nhất trả lời được "cổng đã nói gì".

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {GatewayLog, PaymentOrder, canRequery, orderTone} from '../../../Models/payment';
import {ResponseBackend} from '../../../Models/response';
import {readPayError} from '../../../Services/payApiError';
import {PaymentService} from '../../../Services/paymentService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, TranslateModule, MenuComponent],
  templateUrl: './order-detail.component.html',
  styleUrl: './order-detail.component.scss'
})
export class OrderDetailComponent implements OnInit {
  readonly tone = orderTone;
  readonly canRequery = canRequery;

  code: string = '';
  order: PaymentOrder | null = null;

  loading: boolean = false;
  loadError: string = '';

  asking: boolean = false;
  sending: boolean = false;

  /** Nhật ký nào đang mở xem nguyên văn. */
  openLog: number | null = null;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  paymentService: PaymentService = new PaymentService(this.http);

  ngOnInit(): void {
    const code = this.route.snapshot.paramMap.get('code');
    if (!code) {
      this.loadError = this.translate.instant('pay.notFound');
      return;
    }
    this.code = code;
    this.load();
  }

  load(): void {
    if (!this.code) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    this.asking = false;

    this.paymentService.getOrder(this.code).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success && response.data) {
          this.order = response.data as PaymentOrder;
        } else {
          this.loadError = response.message || this.translate.instant('pay.loadFailed');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.order = null;
        this.loadError = readPayError(error, this.translate, 'pay.loadFailed');
      }
    });
  }

  /* ---------- Hỏi lại cổng thanh toán ---------- */

  ask(): void {
    this.asking = true;
  }

  closeAsk(): void {
    this.asking = false;
  }

  confirmRequery(): void {
    const order = this.order;
    if (!order || this.sending) {
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('pay.needLogin'));
      return;
    }

    this.sending = true;

    this.paymentService.requeryOrder(order.code).subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        this.asking = false;
        if (!response.success) {
          this.toast.error(response.message || this.translate.instant('pay.requeryFailed'));
          return;
        }
        this.toast.success(this.translate.instant('pay.requeryDone'));
        // Tải lại: trạng thái, số lần hỏi và nhật ký đều đổi sau một lần hỏi.
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        this.asking = false;
        this.toast.error(readPayError(error, this.translate, 'pay.requeryFailed'));
      }
    });
  }

  /* ---------- Hiển thị ---------- */

  get companyName(): string {
    const order = this.order;
    if (!order) {
      return '';
    }
    return order.companyName?.trim()
      || this.translate.instant('pay.companyNo', {id: order.companyId});
  }

  get logs(): GatewayLog[] {
    return this.order?.gatewayLogs ?? [];
  }

  toggleLog(id: number): void {
    this.openLog = this.openLog === id ? null : id;
  }

  /**
   * Nhật ký thô: cố làm đẹp JSON cho dễ đọc, nhưng nếu không phải JSON thì
   * hiện nguyên văn. `payload` là CHUỖI chứ không phải object, và mỗi `kind`
   * một hình khác nhau nên không bóc trường được.
   */
  prettyPayload(payload: string | null): string {
    if (!payload) {
      return '';
    }
    try {
      return JSON.stringify(JSON.parse(payload), null, 2);
    } catch {
      return payload;
    }
  }

  /** Bóc tách tiền chỉ đáng bày khi có giảm hoặc có trừ tiền gói cũ. */
  get hasBreakdown(): boolean {
    return !!this.order?.discountAmount || !!this.order?.creditAmount;
  }

  openCompany(): void {
    if (this.order?.companyId) {
      this.router.navigate(['/companies', this.order.companyId]);
    }
  }

  openSubscription(): void {
    if (this.order?.companyId) {
      this.router.navigate(['/subscriptions/companies', this.order.companyId]);
    }
  }

  goList(): void {
    this.router.navigate(['/payment-orders']);
  }

  reload(): void {
    this.load();
  }
}
