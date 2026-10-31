// Gói dịch vụ và kỳ mua: /plans
//
// Hai thứ trên một màn vì chúng là hai nửa của CÙNG một bảng giá: gói nói bán
// cái gì với giá một tháng bao nhiêu, kỳ mua nói mua nhiều tháng thì giảm bao
// nhiêu. Tách hai màn thì phải nhảy qua lại mới dựng nổi một bảng giá.
//
// Kỳ mua chỉ có ba trường nên sửa ngay tại hàng. Gói có mười bốn trường nên đi
// sang biểu mẫu riêng.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {ResponseBackend} from '../../../Models/response';
import {
  BillingPeriod,
  PeriodForm,
  SubscriptionPlan
} from '../../../Models/subscription';
import {readPayError} from '../../../Services/payApiError';
import {SubscriptionService} from '../../../Services/subscriptionService';
import {ToastService} from '../../../Services/toastService';
import {MenuComponent} from '../../Share/menu/menu.component';

@Component({
  selector: 'app-plan-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslateModule, MenuComponent],
  templateUrl: './plan-list.component.html',
  styleUrl: './plan-list.component.scss'
})
export class PlanListComponent implements OnInit {
  plans: SubscriptionPlan[] = [];
  periods: BillingPeriod[] = [];

  loading: boolean = false;
  loadError: string = '';
  periodError: string = '';

  /** Kỳ mua đang sửa; -1 nghĩa là đang thêm mới; null là không mở gì. */
  editingPeriod: number | null = null;
  form: PeriodForm = {months: 1, discountPercent: 0, active: true};
  formError: string = '';
  sending: boolean = false;

  constructor(private http: HttpClient,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  subscriptionService: SubscriptionService = new SubscriptionService(this.http);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.loadError = '';
    this.closeForm();

    this.subscriptionService.plans().subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        // Mảng phẳng, không phải vỏ phân trang.
        this.plans = response.success && Array.isArray(response.data) ? response.data : [];
        if (!response.success) {
          this.loadError = response.message || this.translate.instant('pay.loadFailed');
        }
        this.loadPeriods();
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.plans = [];
        this.loadError = readPayError(error, this.translate, 'pay.loadFailed');
        // Vẫn thử kỳ mua: nếu hỏng vì thiếu quyền thì cũng hỏng, nhưng nếu
        // hỏng vì lý do khác thì một nửa màn vẫn dùng được.
        this.loadPeriods();
      }
    });
  }

  private loadPeriods(): void {
    this.periodError = '';
    this.subscriptionService.periods().subscribe({
      next: (response: ResponseBackend) => {
        this.periods = response.success && Array.isArray(response.data) ? response.data : [];
        if (!this.periods.length && !response.success) {
          this.periodError = response.message || this.translate.instant('pay.periodLoadFailed');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.periods = [];
        this.periodError = readPayError(error, this.translate, 'pay.periodLoadFailed');
      }
    });
  }

  /* ---------- Kỳ mua: thêm và sửa tại hàng ---------- */

  addPeriod(): void {
    this.editingPeriod = -1;
    this.form = {months: 1, discountPercent: 0, active: true};
    this.formError = '';
  }

  editPeriod(period: BillingPeriod): void {
    this.editingPeriod = period.id;
    this.form = {
      months: period.months,
      discountPercent: period.discountPercent,
      active: period.active
    };
    this.formError = '';
  }

  closeForm(): void {
    this.editingPeriod = null;
    this.formError = '';
  }

  savePeriod(): void {
    if (this.sending || this.editingPeriod === null) {
      return;
    }
    // Chặn tại chỗ những giá trị backend chắc chắn từ chối, để không mất một
    // lượt mạng chỉ để nhận lại 400.
    if (!Number.isInteger(this.form.months) || this.form.months < 1) {
      this.formError = this.translate.instant('pay.monthsBad');
      return;
    }
    if (!Number.isInteger(this.form.discountPercent)
      || this.form.discountPercent < 0 || this.form.discountPercent > 100) {
      this.formError = this.translate.instant('pay.discountBad');
      return;
    }

    this.sending = true;
    const creating = this.editingPeriod === -1;
    const call = creating
      ? this.subscriptionService.createPeriod(this.form)
      : this.subscriptionService.updatePeriod(this.editingPeriod, this.form);

    call.subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.formError = response.message || this.translate.instant('pay.saveFailed');
          return;
        }
        this.toast.success(this.translate.instant(
          creating ? 'pay.periodCreated' : 'pay.periodSaved'));
        this.closeForm();
        this.loadPeriods();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        // 409 ở đây nghĩa là đã có kỳ mua cùng số tháng.
        this.formError = error.status === 409
          ? this.translate.instant('pay.periodDuplicate', {months: this.form.months})
          : readPayError(error, this.translate, 'pay.saveFailed');
      }
    });
  }

  /* ---------- Hiển thị ---------- */

  /** Suất rỗng là KHÔNG GIỚI HẠN, không phải 0. */
  isUnlimited(value: number | null): boolean {
    return value === null || value === undefined;
  }

  /** Bảng giá backend tính sẵn, sắp theo số tháng để đọc được. */
  pricesOf(plan: SubscriptionPlan): {months: number; amount: number; discountPercent: number}[] {
    return [...(plan.prices ?? [])].sort((a, b) => a.months - b.months);
  }

  get activePlans(): number {
    return this.plans.filter(p => p.active).length;
  }

  reload(): void {
    this.load();
  }
}
