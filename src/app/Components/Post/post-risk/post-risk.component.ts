// Kết quả AI rà soát một tin. AI chỉ gợi ý chỗ cần xem: màn này không tự kích hoạt
// việc ẩn hay gỡ tin nào, Admin đọc dấu hiệu và trích dẫn rồi tự quyết.

import {CommonModule} from '@angular/common';
import {Component, EventEmitter, Input, Output} from '@angular/core';
import {TranslateModule, TranslateService} from '@ngx-translate/core';

import {RiskAssessment, RiskResult} from '../../../Models/post';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

@Component({
  selector: 'app-post-risk',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, TranslateModule],
  templateUrl: './post-risk.component.html',
  styleUrl: './post-risk.component.scss'
})
export class PostRiskComponent {

  @Input() assessment: RiskAssessment | null | undefined;
  /** Dạng một dòng cho hàng danh sách. */
  @Input() compact: boolean = false;
  /** Đã hỏi lại đủ số lần mà vẫn đang phân tích. */
  @Input() stalled: boolean = false;
  @Output() reload = new EventEmitter<void>();
  /**
   * Chỉ màn chi tiết truyền vào: id phần tử tô màu đầu tiên của từng dấu hiệu
   * trong nội dung tin, null khi trích dẫn không nằm trong phần đang hiển thị
   * (vd. trích từ lương hay tên công ty, vốn được định dạng lại khi hiện ra).
   */
  @Input() anchors: (string | null)[] | null = null;
  /** Dấu hiệu đang được làm nổi trong nội dung tin. */
  @Input() focused: number | null = null;
  @Output() locate = new EventEmitter<number>();

  constructor(private translate: TranslateService) {
  }

  /** Kết quả chỉ có giá trị khi đã phân tích xong. */
  get result(): RiskResult | null {
    return this.assessment?.status === 'COMPLETED' ? this.assessment.result ?? null : null;
  }

  get canReload(): boolean {
    return this.assessment?.status === 'UNAVAILABLE' || (this.assessment?.status === 'PENDING' && this.stalled);
  }

  /** Không có mức nào mang màu "an toàn": điểm thấp không phải kết luận tin an toàn. */
  toneOf(level: string | null | undefined): string {
    switch (level) {
      case 'HIGH':
        return 'deny';
      case 'MEDIUM':
        return 'wait';
      default:
        return 'off';
    }
  }

  /** Mã backend thêm sau mà chưa có bản dịch thì hiện nguyên mã, không hiện khoá dịch. */
  label(group: string, code: string | null | undefined): string {
    if (!code) {
      return '';
    }
    const key = 'risk.' + group + '.' + code;
    const text = this.translate.instant(key);
    return text === key ? code : text;
  }
}
