// Phần chi tiết theo trạng thái ở cuối trang tổng quan: số phụ của từng nhóm
// và các thanh so sánh độ lớn.
//
// Tách khỏi màn cha để mỗi component nằm trong ngân sách style 10 kB, và vì
// phần này chỉ ĐỌC dữ liệu đã tải — trạng thái tải/lỗi/thiếu quyền của từng
// nhóm đã hiện ở ô tổng quan và khối việc chờ phía trên, nên ở đây nhóm nào
// không có dữ liệu thì đơn giản là không vẽ khối đó.

import {CommonModule} from '@angular/common';
import {Component, Input} from '@angular/core';
import {RouterLink} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {
  AccountsStats,
  ApplicationsStats,
  CompaniesStats,
  PostsStats,
  Tally,
  tallyRows
} from '../../../Models/dashboard';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

/** Thứ tự cố định để cột không nhảy chỗ giữa hai lần tải. */
const ROLE_ORDER = ['ADMIN', 'EMPLOYER', 'JOB_SEEKER'];
const CO_STATUS_ORDER = ['PENDING', 'VERIFIED', 'REJECTED', 'NOT_SUBMITTED'];
const POST_STATUS_ORDER = ['DRAFT', 'ACTIVE', 'CLOSED', 'EXPIRED'];
const MOD_STATUS_ORDER = ['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN', 'NOT_SUBMITTED'];
const APP_STATUS_ORDER = ['APPLIED', 'REVIEWING', 'INTERVIEW', 'OFFER', 'HIRED',
  'REJECTED', 'WITHDRAWN'];

@Component({
  selector: 'app-dash-breakdown',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, TranslateModule, RouterLink],
  templateUrl: './dash-breakdown.component.html',
  styleUrl: './dash-breakdown.component.scss'
})
export class DashBreakdownComponent {
  @Input() accounts: AccountsStats | null = null;
  @Input() companies: CompaniesStats | null = null;
  @Input() posts: PostsStats | null = null;
  @Input() applications: ApplicationsStats | null = null;

  num(value: number | null | undefined): string {
    return (value ?? 0).toLocaleString('vi-VN');
  }

  rolesOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, ROLE_ORDER);
  }

  coStatusOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, CO_STATUS_ORDER);
  }

  postStatusOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, POST_STATUS_ORDER);
  }

  modStatusOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, MOD_STATUS_ORDER);
  }

  appStatusOf(tally: Tally | undefined): {key: string; count: number}[] {
    return tallyRows(tally, APP_STATUS_ORDER);
  }

  /**
   * Bề rộng thanh, theo phần trăm của giá trị lớn nhất trong cùng nhóm.
   *
   * Thanh chỉ mang ĐỘ LỚN nên cả nhóm dùng một màu; danh tính do nhãn bên trái
   * và chấm trạng thái gánh. Tô thanh theo trạng thái là double-encode, và bốn
   * màu trạng thái lại không phân biệt được dưới mù màu.
   */
  barWidth(count: number, rows: {count: number}[]): string {
    const max = Math.max(1, ...rows.map(r => r.count));
    // Giá trị 0 vẫn để lại một vạch mảnh, để hàng không trông như bị thiếu.
    return (count === 0 ? 0 : Math.max(2, (count / max) * 100)) + '%';
  }

  /** Mã màu chấm cho trạng thái công ty và trạng thái kiểm duyệt. */
  tone(key: string): 'wait' | 'done' | 'deny' | 'off' {
    switch (key) {
      case 'PENDING':
        return 'wait';
      case 'VERIFIED':
      case 'APPROVED':
      case 'ACTIVE':
      case 'HIRED':
        return 'done';
      case 'REJECTED':
      case 'HIDDEN':
        return 'deny';
      default:
        return 'off';
    }
  }
}
