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

/** Tên backend đặt cho dòng giao dịch chưa gắn gói, dùng khi nó thiếu `planName`. */
export const UNASSIGNED_PLAN_NAME = 'Giao dịch chưa gắn gói';

/** Dòng giao dịch chưa gắn gói: `planCode` null hoặc thiếu hẳn. */
export function isUnassigned(row: PlanPerformance): boolean {
  return row.planCode === null || row.planCode === undefined || row.planCode === '';
}

/** Tên hiện của một dòng: tên gói, lùi về mã gói, cuối cùng là tên dòng chưa gắn gói. */
export function planLabel(row: PlanPerformance): string {
  return row.planName || row.planCode || UNASSIGNED_PLAN_NAME;
}

/**
 * Sắp một bản sao; tên rỗng lùi về mã gói, so theo tiếng Việt. Hoà thì theo mã
 * để thứ tự ổn định. Dòng chưa gắn gói không có mã nên luôn xếp CUỐI bảng: nó
 * là dòng đối soát, không phải một gói để so với các gói khác.
 */
export function sortPlans(rows: PlanPerformance[], key: PlanSortKey, dir: 'asc' | 'desc'): PlanPerformance[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const loose = Number(isUnassigned(a)) - Number(isUnassigned(b));
    if (loose !== 0) {
      return loose;
    }
    const diff = key === 'planName'
      ? planLabel(a).localeCompare(planLabel(b), 'vi')
      : (a[key] ?? 0) - (b[key] ?? 0);
    return diff !== 0 ? diff * sign : (a.planCode ?? '').localeCompare(b.planCode ?? '');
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
  readonly planLabel = planLabel;
  readonly isUnassigned = isUnassigned;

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
