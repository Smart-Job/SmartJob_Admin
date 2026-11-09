// Bảng hiệu quả theo gói, lấy từ `planPerformance` của `admin/payments/stats`.
//
// Sắp xếp ở PHÍA MÁY: backend trả cả bảng một lần (vài gói), không phân trang,
// nên gọi lại server chỉ để đổi thứ tự là phí. Mặc định xếp theo doanh thu
// giảm dần — câu hỏi đầu tiên của người xem bảng này là "gói nào bán ra tiền".

import {CommonModule} from '@angular/common';
import {Component, EventEmitter, Input, Output} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {GroupState} from '../../../Models/dashboard';
import {PaymentStats, PlanPerformance, vnd} from '../../../Models/payment';

export type PlanSortKey = 'planName' | 'successfulOrders' | 'revenueVnd' | 'activeCompaniesNow';

/** Sắp một bản sao; tên rỗng lùi về mã gói, so theo tiếng Việt. Hoà thì theo mã để thứ tự ổn định. */
export function sortPlans(rows: PlanPerformance[], key: PlanSortKey, dir: 'asc' | 'desc'): PlanPerformance[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const diff = key === 'planName'
      ? (a.planName || a.planCode).localeCompare(b.planName || b.planCode, 'vi')
      : (a[key] ?? 0) - (b[key] ?? 0);
    return diff !== 0 ? diff * sign : a.planCode.localeCompare(b.planCode);
  });
}

@Component({
  selector: 'app-plan-table',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './plan-table.component.html',
  styleUrl: './plan-table.component.scss'
})
export class PlanTableComponent {
  @Input() state!: GroupState<PaymentStats>;
  @Output() retry = new EventEmitter<void>();

  readonly columns: {key: PlanSortKey; label: string; numeric: boolean}[] = [
    {key: 'planName', label: 'dash.plans.plan', numeric: false},
    {key: 'successfulOrders', label: 'dash.plans.orders', numeric: true},
    {key: 'revenueVnd', label: 'dash.plans.revenue', numeric: true},
    {key: 'activeCompaniesNow', label: 'dash.plans.active', numeric: true}
  ];

  sortKey: PlanSortKey = 'revenueVnd';
  sortDir: 'asc' | 'desc' = 'desc';

  readonly vnd = vnd;

  get rows(): PlanPerformance[] {
    const raw = this.state?.data?.planPerformance;
    return Array.isArray(raw) ? sortPlans(raw, this.sortKey, this.sortDir) : [];
  }

  sortBy(key: PlanSortKey): void {
    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
      return;
    }
    this.sortKey = key;
    // Cột số mở đầu bằng lớn nhất; cột tên mở đầu bằng A.
    this.sortDir = key === 'planName' ? 'asc' : 'desc';
  }

  ariaSort(key: PlanSortKey): 'ascending' | 'descending' | 'none' {
    if (this.sortKey !== key) {
      return 'none';
    }
    return this.sortDir === 'asc' ? 'ascending' : 'descending';
  }

  num(value: number | null | undefined): string {
    return (value ?? 0).toLocaleString('vi-VN');
  }
}
