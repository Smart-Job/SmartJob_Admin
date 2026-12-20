// "Việc đang chờ xử lý" — ba hàng việc tồn, mỗi hàng dẫn sang đúng danh sách.
//
// Các số ở đây luôn đếm TẠI LÚC GỌI, không theo khoảng thời gian của bộ lọc.
// Vì vậy link sang danh sách KHÔNG mang theo ngày của biểu đồ, và luôn mở ở
// trang đầu: mang ngày theo thì danh sách sẽ ít hơn con số vừa bấm vào.
//
// Mỗi hàng thuộc một request khác nhau (companies, posts, payments/stats) nên
// có trạng thái riêng: thiếu quyền xem thanh toán chỉ làm trống hàng đơn.

import {CommonModule} from '@angular/common';
import {Component, EventEmitter, Input, Output} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {CompaniesStats, GroupState, PendingRequestRow, PostsStats} from '../../../Models/dashboard';
import {PaymentStats} from '../../../Models/payment';

/** Một hàng việc tồn đã dựng sẵn cho template. */
export interface PendingItem {
  key: 'companies' | 'posts' | 'payments';
  title: string;
  note: string;
  state: GroupState<unknown>;
  count: number | null;
  link: string;
  queryParams: Record<string, string>;
}

@Component({
  selector: 'app-pending-work',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule],
  templateUrl: './pending-work.component.html',
  styleUrl: './pending-work.component.scss'
})
export class PendingWorkComponent {
  @Input() companies!: GroupState<CompaniesStats>;
  @Input() posts!: GroupState<PostsStats>;
  @Input() payments!: GroupState<PaymentStats>;
  /** Mốc "bây giờ" để tính tuổi hồ sơ; spec đặt cố định được. */
  @Input() now: Date = new Date();
  @Output() retry = new EventEmitter<'companies' | 'posts' | 'payments'>();

  constructor(private translate: TranslateService) {
  }

  /**
   * Giữ nguyên dòng theo key. items là getter trả mảng mới mỗi vòng soát thay
   * đổi; không có trackBy thì link của dòng bị thay giữa lúc nhấn và thả chuột,
   * cú click mất và bấm không đi đâu cả.
   */
  byKey(_: number, item: PendingItem): string {
    return item.key;
  }

  get items(): PendingItem[] {
    return [
      {
        key: 'companies', title: 'dash.pending.verification', note: this.oldestNote(),
        state: this.companies, count: this.companies.data?.summary?.pendingVerificationRequests ?? null,
        link: '/company-verification', queryParams: {status: 'PENDING'}
      },
      {
        key: 'posts', title: 'dash.pending.highRisk', note: this.translate.instant('dash.pending.highRiskNote'),
        state: this.posts, count: this.posts.data?.summary?.visibleHighRiskNow ?? null,
        link: '/posts', queryParams: {visibleHighRiskOnly: 'true'}
      },
      {
        key: 'payments', title: 'dash.pending.orders', note: this.translate.instant('dash.pending.ordersNote'),
        state: this.payments, count: this.payments.data?.ordersNeedingAttentionNow ?? null,
        link: '/payment-orders', queryParams: {needsAttention: 'true'}
      }
    ];
  }

  /** Dòng phụ của hàng hồ sơ: hồ sơ chờ lâu nhất và đã chờ bao lâu, nếu có. */
  private oldestNote(): string {
    const oldest: PendingRequestRow | undefined = this.companies.data?.summary?.oldestPendingRequests?.[0];
    if (!oldest) {
      return '';
    }
    const name = oldest.companyName || this.translate.instant('co.noName');
    return this.translate.instant('dash.pending.oldest', {name, age: this.age(oldest.submittedAt)});
  }

  /** "chờ 3 ngày" — đủ để biết có hồ sơ nào bị bỏ quên, không cần tới phút. */
  age(iso: string | null): string {
    const at = iso ? new Date(iso).getTime() : NaN;
    if (isNaN(at)) {
      return '';
    }
    const hours = Math.max(0, Math.floor((this.now.getTime() - at) / 3600000));
    if (hours < 1) {
      return this.translate.instant('dash.age.underHour');
    }
    if (hours < 24) {
      return this.translate.instant('dash.age.hours', {count: hours});
    }
    return this.translate.instant('dash.age.days', {count: Math.floor(hours / 24)});
  }

  num(value: number): string {
    return value.toLocaleString('vi-VN');
  }
}
