// Doanh thu: /revenue
//
// Quy ước đồ hoạ theo đúng lối của màn Tổng quan: thanh so sánh độ lớn dùng
// MỘT màu, danh tính do nhãn và chấm bên cạnh mang, vì bảng màu phân loại của
// bộ nhận diện này không qua được phép kiểm tách màu cho người khó phân biệt
// màu (đã ghi trong màn Tổng quan).

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {SeriesPoint} from '../../../Models/dashboard';
import {
  PaymentStats,
  orderTone
} from '../../../Models/payment';
import {ResponseBackend} from '../../../Models/response';
import {readPayError} from '../../../Services/payApiError';
import {PaymentService} from '../../../Services/paymentService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {TrendChartComponent} from '../../Share/trend-chart/trend-chart.component';

@Component({
  selector: 'app-revenue',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, MenuComponent, TrendChartComponent],
  templateUrl: './revenue.component.html',
  styleUrl: './revenue.component.scss'
})
export class RevenueComponent implements OnInit {
  readonly tone = orderTone;
  /** Khoảng thời gian bày sẵn, tính theo ngày. */
  readonly ranges = [7, 30, 90];

  stats: PaymentStats | null = null;

  days: number = 30;

  loading: boolean = false;
  reloading: boolean = false;
  loadError: string = '';

  constructor(private http: HttpClient,
              private translate: TranslateService) {
  }

  paymentService: PaymentService = new PaymentService(this.http);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    // Lần đầu thì hiện khung chờ; đổi khoảng thì giữ khung cũ mờ đi, để trang
    // không nhảy.
    if (this.stats) {
      this.reloading = true;
    } else {
      this.loading = true;
    }
    this.loadError = '';

    const to = new Date();
    const from = new Date(to.getTime() - this.days * 86400000);

    this.paymentService.stats(from.toISOString(), to.toISOString()).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        this.reloading = false;
        if (response.success && response.data) {
          this.stats = response.data as PaymentStats;
        } else {
          this.stats = null;
          this.loadError = response.message || this.translate.instant('pay.loadFailed');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.reloading = false;
        this.stats = null;
        this.loadError = readPayError(error, this.translate, 'pay.loadFailed');
      }
    });
  }

  setDays(value: number): void {
    if (this.days === value) {
      return;
    }
    this.days = value;
    this.load();
  }

  /* ---------- Doanh thu theo ngày ---------- */

  /**
   * Đổi `revenueByDay` sang hình mà biểu đồ đường đang dùng.
   *
   * Vẽ DOANH THU, không vẽ số đơn: hai thang đo khác nhau trên cùng một trục
   * là lỗi biểu đồ nặng nhất, và số đơn đã có ở phần trạng thái bên dưới.
   */
  get series(): SeriesPoint[] {
    return (this.stats?.revenueByDay ?? []).map(d => ({
      bucketStart: d.day,
      bucketEndExclusive: d.day,
      count: d.revenue
    }));
  }

  get totalRevenue(): number {
    return (this.stats?.revenueByDay ?? []).reduce((sum, d) => sum + (d.revenue ?? 0), 0);
  }

  get totalOrders(): number {
    return (this.stats?.revenueByDay ?? []).reduce((sum, d) => sum + (d.orders ?? 0), 0);
  }

  /* ---------- Thanh so sánh độ lớn ---------- */

  /** Giá trị 0 vẫn để lại một vạch mảnh, để hàng không trông như bị thiếu. */
  barWidth(value: number, rows: {value: number}[]): string {
    const max = Math.max(1, ...rows.map(r => r.value));
    return (value === 0 ? 0 : Math.max(2, (value / max) * 100)) + '%';
  }

  get planRows(): {key: string; value: number; orders: number}[] {
    return (this.stats?.revenueByPlan ?? [])
      .map(p => ({
        key: p.purchaseType ? p.planCode + ' · ' + p.purchaseType : p.planCode,
        value: p.revenue ?? 0,
        orders: p.orders ?? 0
      }))
      .sort((a, b) => b.value - a.value);
  }

  get statusRows(): {key: string; value: number}[] {
    return (this.stats?.ordersByStatus ?? [])
      .map(s => ({key: s.status, value: s.orders ?? 0}));
  }

  get companyRows(): {key: string; value: number}[] {
    return (this.stats?.companiesByPlan ?? [])
      .map(p => ({key: p.planCode, value: p.companies ?? 0}))
      .sort((a, b) => b.value - a.value);
  }

  get featureRows(): {key: string; value: number; quantity: number}[] {
    return (this.stats?.usageByFeature ?? [])
      .map(f => ({key: f.feature, value: f.uses ?? 0, quantity: f.quantity ?? 0}))
      .sort((a, b) => b.value - a.value);
  }
}
