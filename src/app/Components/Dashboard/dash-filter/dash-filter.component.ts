// Bộ lọc của trang tổng quan: Từ ngày / Đến ngày + Áp dụng, mốc nhanh (hôm
// nay, 7 ngày, 30 ngày, tháng này), gộp ngày/tháng và nút xoá bộ lọc.
//
// Chỉ giữ và kiểm giá trị; đổi sang query (from/to hay dateFrom/dateTo) là
// việc của màn cha và các service. Khoảng tự chọn kiểm NGAY Ở ĐÂY theo đúng
// luật của backend (Models/dashboard.ts › rangeError) để người dùng đọc được
// lý do trước khi bấm, thay vì nhận một 400 cho cả năm request.
//
// Dạng thanh gọn: một hàng mốc nhanh + "Tự chọn" + gộp ngày/tháng + khoảng
// đang xem. Hai ô ngày chỉ mở ra (hàng thứ hai) khi bấm "Tự chọn", khi bộ lọc
// đang là khoảng tự chọn, hoặc khi có lỗi cần đọc.
//
// Hai ô ngày chỉ là bản nháp: chọn dở không bắn request; Áp dụng mới đổi bộ lọc.
// Mốc nhanh điền luôn hai ô bằng ngày Việt Nam để người dùng thấy khoảng sẽ xem.
// Không bao giờ điền hai ô bằng `from/to` UTC của API thanh toán.

import {CommonModule} from '@angular/common';
import {Component, EventEmitter, Input, OnChanges, Output, SimpleChanges} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {TranslateModule} from '@ngx-translate/core';
import {
  DEFAULT_FILTER,
  DashFilter,
  GroupBy,
  RANGE_PRESETS,
  RangePreset,
  rangeError,
  rangeOf,
  todayVn,
  viDay
} from '../../../Models/dashboard';
import {DatePickerComponent} from '../../Share/date-picker/date-picker.component';

@Component({
  selector: 'app-dash-filter',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, DatePickerComponent],
  templateUrl: './dash-filter.component.html',
  styleUrl: './dash-filter.component.scss'
})
export class DashFilterComponent implements OnChanges {
  readonly presets = RANGE_PRESETS;
  readonly viDay = viDay;

  @Input() filter!: DashFilter;
  /** Khoảng backend thực sự đã dùng (`data.period` của bốn API dashboard). */
  @Input() effectiveFrom: string | null = null;
  @Input() effectiveTo: string | null = null;
  @Output() filterChange = new EventEmitter<DashFilter>();

  draftFrom: string = '';
  draftTo: string = '';
  /** Khoá i18n của lỗi, chỉ hiện sau khi bấm Áp dụng. */
  error: string | null = null;
  /** Người dùng vừa bấm "Tự chọn" để mở hai ô ngày. */
  customOpen: boolean = false;

  /** Trần của ô ngày: hôm nay theo giờ Việt Nam, cùng mốc backend chặn. */
  readonly today: string = todayVn();

  ngOnChanges(changes: SimpleChanges): void {
    // Chỉ đồng bộ hai ô khi bộ lọc đổi; dữ liệu về (effective*) không được
    // ghi đè ngày người dùng đang gõ dở.
    if (changes['filter'] && this.filter) {
      const range = this.filter.preset !== null
        ? rangeOf(this.filter.preset, this.today)
        : {from: this.filter.from, to: this.filter.to};
      this.draftFrom = range.from;
      this.draftTo = range.to;
      this.error = null;
    }
  }

  get isCustom(): boolean {
    return this.filter.preset === null;
  }

  /** Hàng ô ngày: mở khi bấm Tự chọn, khi đang xem khoảng tự chọn, hoặc khi có lỗi. */
  get showCustom(): boolean {
    return this.customOpen || this.isCustom || !!this.error;
  }

  toggleCustom(): void {
    // Đang xem khoảng tự chọn thì hàng ô ngày luôn mở; nút chỉ mở/gập khi đang ở mốc nhanh.
    if (this.isCustom) {
      return;
    }
    this.customOpen = !this.customOpen;
    if (!this.customOpen) {
      this.error = null;
    }
  }

  /** Đang khác mặc định thì mới có gì để xoá. */
  get canClear(): boolean {
    return this.filter.preset !== DEFAULT_FILTER.preset || this.filter.groupBy !== DEFAULT_FILTER.groupBy;
  }

  setPreset(preset: RangePreset): void {
    if (this.filter.preset === preset) {
      return;
    }
    this.error = null;
    this.customOpen = false;
    this.filterChange.emit({preset, from: '', to: '', groupBy: this.filter.groupBy});
  }

  apply(): void {
    const from = (this.draftFrom ?? '').trim();
    const to = (this.draftTo ?? '').trim();
    this.error = rangeError(from, to, this.today);
    if (this.error) {
      return;
    }
    this.filterChange.emit({preset: null, from, to, groupBy: this.filter.groupBy});
  }

  /** Xoá bộ lọc: bỏ cả hai ngày, gửi `groupBy=DAY` (backend lấy 30 ngày gần nhất). */
  clear(): void {
    this.error = null;
    this.customOpen = false;
    this.filterChange.emit({...DEFAULT_FILTER});
  }

  setGroupBy(groupBy: GroupBy): void {
    if (this.filter.groupBy === groupBy) {
      return;
    }
    // Đổi cách gộp không đổi khoảng chọn.
    this.filterChange.emit({...this.filter, groupBy});
  }
}
