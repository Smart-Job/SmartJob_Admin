// Gói của một doanh nghiệp: /subscriptions/companies/:companyId
//
// Ba thứ trên một màn: gói đang dùng kèm hạn mức, lịch sử các lần mua, và việc
// TẶNG hoặc GIA HẠN gói. Tặng gói nằm ở đây vì nó cần `companyId` — bày nó ở
// danh sách thì phải gõ tay số doanh nghiệp, mà gõ sai một số là tặng cho
// người khác.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {ResponseBackend} from '../../../Models/response';
import {
  GRANT_REASON_MIN,
  CompanySubscription,
  CompanySubscriptionDetail,
  Quota,
  SubscriptionOverview,
  SubscriptionPlan,
  quotaPercent,
  subscriptionTone
} from '../../../Models/subscription';
import {readPayError} from '../../../Services/payApiError';
import {SubscriptionService} from '../../../Services/subscriptionService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';
import {ComboOption, ComboOptionCache, ComboboxComponent} from '../../Share/combobox/combobox.component';

@Component({
  selector: 'app-company-subscription',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, TranslateModule, MenuComponent, ComboboxComponent],
  templateUrl: './company-subscription.component.html',
  styleUrl: './company-subscription.component.scss'
})
export class CompanySubscriptionComponent implements OnInit {
  readonly tone = subscriptionTone;
  readonly percent = quotaPercent;
  readonly reasonMin = GRANT_REASON_MIN;

  companyId: number | null = null;
  current: SubscriptionOverview | null = null;
  history: CompanySubscription[] = [];
  /** Để chọn gói khi tặng. Hỏng thì không tặng được, nhưng vẫn xem được. */
  plans: SubscriptionPlan[] = [];
  plansError: string = '';

  loading: boolean = false;
  loadError: string = '';

  /** Biểu mẫu tặng gói. Mở ra mới hiện, vì đây là lệnh cho không. */
  granting: boolean = false;
  grantPlanCode: string = '';
  grantMonths: number = 1;
  grantReason: string = '';
  grantError: string = '';
  sending: boolean = false;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  subscriptionService: SubscriptionService = new SubscriptionService(this.http);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('companyId');
    if (!id || !Number.isInteger(Number(id))) {
      this.loadError = this.translate.instant('pay.notFound');
      return;
    }
    this.companyId = Number(id);
    this.load();
    this.loadPlans();
  }

  load(): void {
    const id = this.companyId;
    if (id === null) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    this.closeGrant();

    this.subscriptionService.byCompany(id).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (!response.success) {
          this.loadError = response.message || this.translate.instant('pay.loadFailed');
          return;
        }
        const detail = (response.data ?? {}) as Partial<CompanySubscriptionDetail>;
        // `current` CÓ THỂ NULL khi doanh nghiệp chưa từng mua gói nào. Không
        // được để nó quyết định cả màn có hiện hay không.
        this.current = detail.current ?? null;
        this.history = Array.isArray(detail.history) ? detail.history : [];
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.current = null;
        this.history = [];
        this.loadError = readPayError(error, this.translate, 'pay.loadFailed');
      }
    });
  }

  private loadPlans(): void {
    this.plansError = '';
    this.subscriptionService.plans().subscribe({
      next: (response: ResponseBackend) => {
        const all: SubscriptionPlan[] = response.success && Array.isArray(response.data)
          ? response.data : [];
        // Chỉ tặng được gói đang bật.
        this.plans = all.filter(p => p.active);
      },
      error: (error: HttpErrorResponse) => {
        this.plans = [];
        this.plansError = readPayError(error, this.translate, 'pay.loadFailed');
      }
    });
  }

  /* ---------- Tặng hoặc gia hạn ---------- */

  private planCache = new ComboOptionCache();

  get planOptions(): ComboOption[] {
    return this.planCache.get(this.plans.map(p => ({value: p.code, label: p.name})));
  }

  openGrant(): void {
    this.granting = true;
    this.grantPlanCode = this.current?.planCode ?? this.plans[0]?.code ?? '';
    this.grantMonths = 1;
    this.grantReason = '';
    this.grantError = '';
  }

  closeGrant(): void {
    this.granting = false;
    this.grantReason = '';
    this.grantError = '';
  }

  confirmGrant(): void {
    const id = this.companyId;
    if (id === null || this.sending) {
      return;
    }
    if (!this.grantPlanCode) {
      this.grantError = this.translate.instant('pay.grantPlanRequired');
      return;
    }
    if (!Number.isInteger(this.grantMonths) || this.grantMonths < 1) {
      this.grantError = this.translate.instant('pay.monthsBad');
      return;
    }
    // Lý do BẮT BUỘC và được ghi vào nhật ký kiểm toán: đây là lệnh cho gói
    // mà không qua thanh toán, nên lý do là thứ duy nhất giải thích được về sau.
    if (!this.grantReason.trim()) {
      this.grantError = this.translate.instant('pay.reasonRequired');
      return;
    }
    // Backend đòi ít nhất 10 ký tự — luật thật, spec không ghi.
    if (this.grantReason.trim().length < GRANT_REASON_MIN) {
      this.grantError = this.translate.instant('pay.reasonTooShort', {min: GRANT_REASON_MIN});
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('pay.needLogin'));
      return;
    }

    this.sending = true;

    this.subscriptionService.grant({
      companyId: id,
      planCode: this.grantPlanCode,
      months: this.grantMonths,
      reason: this.grantReason
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.grantError = response.message || this.translate.instant('pay.grantFailed');
          return;
        }
        this.toast.success(this.translate.instant('pay.granted'));
        // Tải lại: gói đang dùng, hạn mức và lịch sử đều đổi.
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        this.grantError = readPayError(error, this.translate, 'pay.grantFailed');
      }
    });
  }

  /* ---------- Hiển thị ---------- */

  get title(): string {
    return this.current?.companyName?.trim()
      || this.translate.instant('pay.companyNo', {id: this.companyId});
  }

  /** Ba hạn mức thành một danh sách để vẽ chung một kiểu. */
  get quotas(): {key: string; quota: Quota}[] {
    const current = this.current;
    if (!current) {
      return [];
    }
    const rows: {key: string; quota: Quota}[] = [];
    if (current.posts) {
      rows.push({key: 'posts', quota: current.posts});
    }
    if (current.featured) {
      rows.push({key: 'featured', quota: current.featured});
    }
    if (current.interviewMinutes) {
      rows.push({key: 'minutes', quota: current.interviewMinutes});
    }
    return rows;
  }

  /** Không giới hạn thì không có phần trăm, và vẽ thanh nào cũng là bịa. */
  isUnlimited(quota: Quota): boolean {
    return quota.limit === null || quota.limit === undefined;
  }

  openCompany(): void {
    if (this.companyId !== null) {
      this.router.navigate(['/companies', this.companyId]);
    }
  }

  goList(): void {
    this.router.navigate(['/subscriptions']);
  }

  reload(): void {
    this.load();
  }
}
