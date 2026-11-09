// Bộ lọc của trang tổng quan: mốc có sẵn, khoảng tự chọn, và gộp ngày/tháng.
//
// Chỉ giữ và kiểm giá trị; đổi sang query (from/to hay dateFrom/dateTo) là
// việc của màn cha và các service. Khoảng tự chọn kiểm NGAY Ở ĐÂY theo đúng
// luật của backend (Models/dashboard.ts › rangeError) để người dùng đọc được
// lý do trước khi bấm, thay vì nhận một 400 cho cả năm request.

import {CommonModule} from '@angular/common';
import {Component, EventEmitter, Input, OnChanges, Output} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslateModule} from '@ngx-translate/core';
import {DashFilter, GroupBy, RANGE_PRESETS, RangeDays, rangeError, todayVn} from '../../../Models/dashboard';

@Component({
  selector: 'app-dash-filter',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './dash-filter.component.html',
  styleUrl: './dash-filter.component.scss'
})
export class DashFilterComponent implements OnChanges {
  readonly presets = RANGE_PRESETS;

  @Input() filter!: DashFilter;
  /** Khoảng backend thực sự đã dùng — lần tải mặc định FE không tự biết ngày. */
  @Input() effectiveFrom: string | null = null;
  @Input() effectiveTo: string | null = null;
  @Output() filterChange = new EventEmitter<DashFilter>();

  /** Đang mở hai ô ngày (chưa áp dụng thì chưa đổi bộ lọc). */
  customOpen: boolean = false;
  draftFrom: string = '';
  draftTo: string = '';
  /** Khoá i18n của lỗi, chỉ hiện sau khi bấm Áp dụng. */
  error: string | null = null;

  /** Trần của ô ngày: hôm nay theo giờ Việt Nam, cùng mốc backend chặn. */
  readonly today: string = todayVn();

  ngOnChanges(): void {
    if (this.filter?.days === null) {
      this.customOpen = true;
      this.draftFrom = this.filter.from;
      this.draftTo = this.filter.to;
    }
  }

  get isCustom(): boolean {
    return this.filter.days === null;
  }

  setDays(days: RangeDays): void {
    if (this.filter.days === days) {
      return;
    }
    this.customOpen = false;
    this.error = null;
    // Mốc 90 ngày thì gom theo tháng dễ đọc hơn 90 cột sát nhau.
    this.filterChange.emit({days, from: '', to: '', groupBy: days >= 90 ? 'MONTH' : 'DAY'});
  }

  openCustom(): void {
    this.customOpen = true;
    // Mở ra với khoảng đang xem để chỉnh một đầu, khỏi gõ lại cả hai.
    if (!this.draftFrom && !this.draftTo) {
      this.draftFrom = this.effectiveFrom ?? '';
      this.draftTo = this.effectiveTo ?? '';
    }
  }

  apply(): void {
    this.error = rangeError(this.draftFrom, this.draftTo, this.today);
    if (this.error) {
      return;
    }
    this.filterChange.emit({days: null, from: this.draftFrom, to: this.draftTo, groupBy: this.filter.groupBy});
  }

  setGroupBy(groupBy: GroupBy): void {
    if (this.filter.groupBy === groupBy) {
      return;
    }
    this.filterChange.emit({...this.filter, groupBy});
  }
}
