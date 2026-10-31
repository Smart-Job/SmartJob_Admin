// Tạo và sửa gói dịch vụ: /plans/create và /plans/:id
//
// Một component cho cả hai việc, như màn template CV: mười bốn trường y nhau,
// để hai bản thì hai bản sẽ trôi khỏi nhau.
//
// KHÔNG CÓ `GET /admin/subscriptions/plans/{id}`. Muốn sửa một gói thì phải
// tải CẢ danh sách rồi tìm theo id — đã soát lại trong spec, nhóm này chỉ có
// GET danh sách, POST, và PUT theo id.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {ResponseBackend} from '../../../Models/response';
import {
  MIN_PAID_PRICE,
  PlanForm,
  SubscriptionPlan,
  emptyPlanForm,
  planToForm
} from '../../../Models/subscription';
import {readPayError} from '../../../Services/payApiError';
import {SubscriptionService} from '../../../Services/subscriptionService';
import {ToastService} from '../../../Services/toastService';
import {MenuComponent} from '../../Share/menu/menu.component';

@Component({
  selector: 'app-plan-form',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, MenuComponent],
  templateUrl: './plan-form.component.html',
  styleUrl: './plan-form.component.scss'
})
export class PlanFormComponent implements OnInit {
  planId: number | null = null;
  /** Gói đang sửa, giữ lại để biết nó có phải gói miễn phí. */
  plan: SubscriptionPlan | null = null;
  form: PlanForm = emptyPlanForm();

  loading: boolean = false;
  loadError: string = '';
  saveError: string = '';
  fieldErrors: Record<string, string> = {};
  sending: boolean = false;

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  subscriptionService: SubscriptionService = new SubscriptionService(this.http);

  get editing(): boolean {
    return this.planId !== null;
  }

  /** Gói miễn phí: backend bắt luôn 0đ và luôn bật, nên hai ô đó khoá lại. */
  get isFree(): boolean {
    return this.plan?.free === true;
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id === null) {
      return;
    }
    if (!Number.isInteger(Number(id))) {
      this.loadError = this.translate.instant('pay.notFound');
      return;
    }
    this.planId = Number(id);
    this.load();
  }

  /** Tải danh sách rồi lọc ra một gói — không có endpoint lấy một gói. */
  private load(): void {
    this.loading = true;
    this.loadError = '';

    this.subscriptionService.plans().subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        const all: SubscriptionPlan[] = response.success && Array.isArray(response.data)
          ? response.data : [];
        const found = all.find(p => p.id === this.planId) ?? null;
        if (!found) {
          this.loadError = this.translate.instant('pay.planNotFound');
          return;
        }
        this.plan = found;
        this.form = planToForm(found);
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.loadError = readPayError(error, this.translate, 'pay.loadFailed');
      }
    });
  }

  /* ---------- Lưu ---------- */

  save(): void {
    if (this.sending) {
      return;
    }
    this.fieldErrors = {};
    this.saveError = '';

    if (!this.form.code.trim()) {
      this.fieldErrors['code'] = this.translate.instant('pay.required');
    }
    if (!this.form.name.trim()) {
      this.fieldErrors['name'] = this.translate.instant('pay.required');
    }
    for (const key of ['monthlyPrice', 'featuredDays', 'postVisibleDays',
                       'listingPriority'] as (keyof PlanForm)[]) {
      const value = this.form[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        this.fieldErrors[key] = this.translate.instant('pay.numberBad');
      }
    }
    // Suất để trống là hợp lệ (không giới hạn); có điền thì phải là số không âm.
    for (const key of ['postQuota', 'featuredQuota',
                       'interviewMinutes'] as (keyof PlanForm)[]) {
      const value = this.form[key];
      if (value !== null && (typeof value !== 'number' || !Number.isFinite(value)
        || value < 0)) {
        this.fieldErrors[key] = this.translate.instant('pay.numberBad');
      }
    }
    // Luật giá thật của backend (spec không ghi): 0 hoặc từ 10.000 trở lên.
    const price = this.form.monthlyPrice;
    if (!this.fieldErrors['monthlyPrice'] && price > 0 && price < MIN_PAID_PRICE) {
      this.fieldErrors['monthlyPrice'] = this.translate.instant('pay.priceTooLow',
        {min: MIN_PAID_PRICE.toLocaleString('vi-VN')});
    }
    // Gói miễn phí: luôn 0đ và luôn bật. Ô đã khoá, nhưng giữ cả chốt ở đây
    // cho chắc.
    if (this.isFree) {
      this.form.monthlyPrice = 0;
      this.form.active = true;
    }
    if (Object.keys(this.fieldErrors).length) {
      this.saveError = this.translate.instant('pay.fixFields');
      return;
    }

    this.sending = true;
    const call = this.editing
      ? this.subscriptionService.updatePlan(this.planId!, this.form)
      : this.subscriptionService.createPlan(this.form);

    call.subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.saveError = response.message || this.translate.instant('pay.saveFailed');
          return;
        }
        this.toast.success(this.translate.instant(
          this.editing ? 'pay.planSaved' : 'pay.planCreated'));
        this.router.navigate(['/plans']);
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        if (error.status === 409) {
          // 409 khi tạo = mã gói đã tồn tại.
          this.fieldErrors['code'] = this.translate.instant('pay.codeTaken');
          this.saveError = this.translate.instant('pay.fixFields');
          return;
        }
        this.saveError = readPayError(error, this.translate, 'pay.saveFailed');
      }
    });
  }

  /**
   * Ô suất: chuỗi rỗng phải thành `null` (không giới hạn), KHÔNG thành 0.
   *
   * `[(ngModel)]` trên input number trả `null` khi ô rỗng, nhưng cũng trả
   * chuỗi khi người dùng dán chữ vào, nên chuẩn hoá một lần ở đây.
   */
  onQuotaChange(key: 'postQuota' | 'featuredQuota' | 'interviewMinutes', raw: unknown): void {
    if (raw === null || raw === undefined || raw === '') {
      this.form[key] = null;
    } else {
      const value = Number(raw);
      this.form[key] = Number.isFinite(value) ? value : null;
    }
    delete this.fieldErrors[key];
  }

  clearError(key: string): void {
    delete this.fieldErrors[key];
    this.saveError = '';
  }

  goList(): void {
    this.router.navigate(['/plans']);
  }

  reload(): void {
    this.load();
  }
}
