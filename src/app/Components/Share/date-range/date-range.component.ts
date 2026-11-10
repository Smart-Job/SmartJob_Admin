// Một khoảng ngày "từ – tới" cho dải lọc của các màn danh sách.
//
// Cùng khuôn với hai khoảng ngày ở màn người dùng (Components/AdminUser/
// user-list): hai ô chọn ngày (app-date-picker, luôn hiện dd/MM/yyyy), đổi ô nào là báo `changed` để màn cha
// tìm lại ngay như các chip, và tự hiện dòng nhắc khi khoảng bị ngược.
// Tách thành component vì có sáu màn dùng: chép sáu lần thì nhãn aria, ràng
// buộc min/max và dòng nhắc sẽ trôi mỗi nơi một kiểu.
//
// Component CHỈ giữ chuỗi 'yyyy-MM-dd' của ô nhập. Đổi sang mốc gửi backend
// (bao gồm/loại trừ, có múi giờ) là việc của màn cha qua Models/dateRange.ts,
// vì mỗi API có quy ước đầu mút riêng. Màn cha cũng tự chặn gọi API khi khoảng
// ngược — ở đây chỉ báo cho người dùng thấy.
//
// `:host { display: contents }` để hai ô và dòng nhắc nằm thẳng trong dải flex
// của màn cha, xuống dòng cùng các bộ lọc khác.

import {CommonModule} from '@angular/common';
import {Component, EventEmitter, Input, Output} from '@angular/core';
import {DatePickerComponent} from '../date-picker/date-picker.component';
import {TranslateModule} from '@ngx-translate/core';
import {isReversedRange} from '../../../Models/dateRange';

@Component({
  selector: 'app-date-range',
  standalone: true,
  imports: [CommonModule, TranslateModule, DatePickerComponent],
  templateUrl: './date-range.component.html',
  styleUrl: './date-range.component.scss'
})
export class DateRangeComponent {
  /** Khoá i18n của nhãn, ví dụ 'common.filterCreated'. */
  @Input() label: string = '';
  @Input() from: string = '';
  @Input() to: string = '';
  @Output() fromChange = new EventEmitter<string>();
  @Output() toChange = new EventEmitter<string>();
  /** Bắn sau khi một ô đổi xong (sự kiện change), lúc cả hai giá trị đã về màn cha. */
  @Output() changed = new EventEmitter<void>();

  get reversed(): boolean {
    return isReversedRange(this.from, this.to);
  }

  setFrom(value: string): void {
    this.from = value ?? '';
    this.fromChange.emit(this.from);
  }

  setTo(value: string): void {
    this.to = value ?? '';
    this.toChange.emit(this.to);
  }
}
