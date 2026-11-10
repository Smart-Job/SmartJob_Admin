// Biểu đồ đường cho một chuỗi thời gian.
//
// Tự dựng bằng SVG, không kéo thư viện: cả trang chỉ cần một dạng biểu đồ, mà
// thư viện nhỏ nhất cũng nặng hơn phần mã này nhiều lần.
//
// Quy ước đồ hoạ (theo hướng dẫn trực quan hoá):
// - MỘT chuỗi nên KHÔNG có khung chú giải màu; tiêu đề đã nói đang vẽ gì
// - trục dọc chia theo số "tròn" (1, 2, 5 × 10ⁿ), không theo max/2 lẻ
// - đường 2px; điểm vẽ bằng HTML nên luôn tròn dù khung SVG bị kéo giãn
// - lưới là nét liền mảnh một bậc so với nền, không nét đứt
// - nhãn số chỉ ở điểm cuối và điểm cao nhất; rê chuột/Tab thì hiện giá trị
//   đầy đủ kèm ngày dd/MM/yyyy (hoặc MM/yyyy khi gộp theo tháng)
// - có bảng số thay thế cho ai không rê chuột
// - không có điểm nào, hay cả kỳ toàn số 0, thì nói thẳng bằng chữ

import {CommonModule} from '@angular/common';
import {Component, Input, OnChanges} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {SeriesPoint} from '../../../Models/dashboard';
import {displayDate} from '../../../Models/dateFormat';

/** Một điểm đã quy đổi sang toạ độ trong hệ 0..w × 0..h của viewBox. */
export interface Plotted {
  x: number;
  y: number;
  count: number;
  label: string;
  /** Chỉ số gốc, để bảng số và thanh dò khớp nhau. */
  i: number;
}

export interface AxisTick {
  value: number;
  y: number;
}

export interface DateTick {
  x: number;
  text: string;
  /** Mốc ở giữa: ẩn trên màn hẹp để các nhãn không đè nhau. */
  mid: boolean;
}

/** Bước "tròn" gần nhất >= raw: 1, 2, 2.5, 5 × 10ⁿ. */
export function niceStep(raw: number): number {
  if (!(raw > 0)) {
    return 1;
  }
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  const residual = raw / magnitude;
  const nice = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10;
  return nice * magnitude;
}

/**
 * Trục dọc: từ 0 tới một số tròn >= max, chia 2–5 nấc đều. Đếm số lượng thì
 * bước tối thiểu là 1 — không có "0,5 đơn".
 */
export function niceAxis(max: number, integer: boolean, want: number = 4): number[] {
  const top = Math.max(max, integer ? 1 : 0) || 1;
  let step = niceStep(top / want);
  if (integer) {
    step = Math.max(1, Math.ceil(step));
  }
  const count = Math.max(1, Math.ceil(top / step - 1e-9));
  return Array.from({length: count + 1}, (_, k) => +(k * step).toPrecision(12));
}

@Component({
  selector: 'app-trend-chart',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './trend-chart.component.html',
  styleUrl: './trend-chart.component.scss'
})
export class TrendChartComponent implements OnChanges {
  @Input() points: SeriesPoint[] = [];
  /** Nói rõ đang vẽ gì — thay cho khung chú giải. */
  @Input() caption: string = '';
  /** id của tiêu đề, để khối bao ngoài trỏ aria-labelledby vào. */
  @Input() captionId: string | null = null;
  @Input() groupBy: 'DAY' | 'MONTH' = 'DAY';
  /** Mờ đi trong lúc tải lại, giữ nguyên khung thay vì nhảy sang khung chờ. */
  @Input() stale: boolean = false;
  /**
   * Chuỗi doanh thu: `count` là ĐỒNG chứ không phải số lượng. Trục, nhãn số,
   * chú giải và bảng số phải ghi tiền, không thì "1500000" đọc như 1,5 triệu đơn.
   */
  @Input() money: boolean = false;

  /** Giá trị đầy đủ, viết theo vi-VN: "1.250.000 ₫" hoặc "1.250". */
  fmt(value: number): string {
    return this.money
      ? new Intl.NumberFormat('vi-VN', {style: 'currency', currency: 'VND', maximumFractionDigits: 0}).format(value)
      : value.toLocaleString('vi-VN');
  }

  /** Nhãn trục dọc: viết gọn ("1,5 Tr ₫", "12 N") vì cột trục hẹp. */
  axisFmt(value: number): string {
    if (!this.money) {
      return value < 10000
        ? value.toLocaleString('vi-VN')
        : new Intl.NumberFormat('vi-VN', {notation: 'compact', maximumFractionDigits: 1}).format(value);
    }
    return new Intl.NumberFormat('vi-VN', {notation: 'compact', maximumFractionDigits: 1}).format(value) + ' ₫';
  }

  /** Ngày của một mốc: dd/MM/yyyy, hoặc MM/yyyy khi gộp theo tháng. */
  dateText(label: string): string {
    return displayDate(label, this.groupBy === 'MONTH' ? 'month' : 'date');
  }

  /** Hệ toạ độ trong của SVG. Chiều cao thật do CSS quyết. */
  readonly w = 100;
  readonly h = 40;
  /** Chừa chỗ cho nhãn số ở trên. */
  private readonly padTop = 4;
  private readonly padBottom = 0;

  plotted: Plotted[] = [];
  line: string = '';
  area: string = '';
  /** Trần của trục dọc (số tròn), không phải giá trị lớn nhất của chuỗi. */
  max: number = 0;
  total: number = 0;
  axis: AxisTick[] = [];

  /** Điểm đang được dò. null là chưa rê vào. */
  hover: Plotted | null = null;

  /** Bật bảng số thay cho biểu đồ. */
  showTable: boolean = false;

  /** Vài mốc ngày để đặt dưới trục, không in hết mọi cột. */
  ticks: DateTick[] = [];
  /** Nhãn số chỉ ở điểm cuối và điểm cao nhất. */
  peak: Plotted | null = null;
  last: Plotted | null = null;
  /** Điểm cao nhất của cả chuỗi (kể cả khi trùng điểm cuối) — cho dòng tóm tắt. */
  top: Plotted | null = null;

  ngOnChanges(): void {
    this.build();
  }

  /** Cả kỳ không có phát sinh nào: vẫn vẽ đường đáy nhưng nói rõ bằng chữ. */
  get allZero(): boolean {
    return this.plotted.length > 0 && this.total === 0;
  }

  private build(): void {
    const raw = Array.isArray(this.points) ? this.points : [];
    this.total = raw.reduce((sum, p) => sum + (p.count ?? 0), 0);
    this.hover = null;

    if (!raw.length) {
      this.plotted = [];
      this.line = '';
      this.area = '';
      this.max = 0;
      this.axis = [];
      this.ticks = [];
      this.peak = null;
      this.last = null;
      this.top = null;
      return;
    }

    const peakCount = Math.max(0, ...raw.map(p => p.count ?? 0));
    const values = niceAxis(peakCount, !this.money);
    // Trần ít nhất 1 để chuỗi toàn số 0 vẫn vẽ ra một đường đáy thẳng.
    this.max = values[values.length - 1] || 1;

    const usable = this.h - this.padTop - this.padBottom;
    const yOf = (v: number) => this.padTop + usable - (v / this.max) * usable;
    this.axis = values.map(value => ({value, y: yOf(value)}));

    const step = raw.length > 1 ? this.w / (raw.length - 1) : 0;
    this.plotted = raw.map((p, i) => {
      const count = p.count ?? 0;
      return {
        i,
        count,
        label: p.bucketStart,
        x: raw.length > 1 ? i * step : this.w / 2,
        y: yOf(count)
      };
    });

    this.line = this.plotted.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(2) + ' ' + p.y.toFixed(2))
      .join(' ');

    // Vùng tô: đóng xuống đáy để thành một dải loang nhạt.
    const base = this.baseY;
    this.area = this.line
      + ' L' + this.plotted[this.plotted.length - 1].x.toFixed(2) + ' ' + base
      + ' L' + this.plotted[0].x.toFixed(2) + ' ' + base + ' Z';

    this.top = this.plotted.reduce((a, b) => (b.count > a.count ? b : a), this.plotted[0]);
    this.last = this.plotted[this.plotted.length - 1];
    // Trùng nhau thì chỉ giữ nhãn ở điểm cuối, khỏi in hai số lên một chỗ.
    this.peak = this.top.i === this.last.i || this.top.count === 0 ? null : this.top;

    this.ticks = this.pickTicks();
  }

  /** Lấy tối đa 5 mốc, luôn có đầu và cuối. */
  private pickTicks(): DateTick[] {
    const n = this.plotted.length;
    const want = Math.min(5, n);
    const picked: Plotted[] = [];
    if (n <= 5) {
      picked.push(...this.plotted);
    } else {
      const stride = (n - 1) / (want - 1);
      for (let k = 0; k < want; k++) {
        picked.push(this.plotted[Math.round(k * stride)]);
      }
    }
    return picked.map((p, k) => ({
      x: p.x,
      text: this.dateText(p.label),
      mid: k !== 0 && k !== picked.length - 1
    }));
  }

  get baseY(): number {
    return this.h - this.padBottom;
  }

  /** Toạ độ viewBox -> phần trăm của khung vẽ, cho các lớp HTML đè lên SVG. */
  pctX(x: number): string {
    return (x / this.w * 100) + '%';
  }

  pctY(y: number): string {
    return (y / this.h * 100) + '%';
  }

  /* ---------- Dò theo con trỏ ---------- */

  /**
   * Bắt điểm gần nhất theo trục ngang.
   *
   * Người đọc nhắm vào một NGÀY, không nhắm vào đường 2px — nên vùng bắt là cả
   * chiều cao khung, và chỉ cần gần nhất theo x.
   */
  onMove(event: MouseEvent): void {
    const host = event.currentTarget as Element | null;
    if (!host || !this.plotted.length) {
      return;
    }
    const box = host.getBoundingClientRect();
    if (!box.width) {
      return;
    }
    const ratio = (event.clientX - box.left) / box.width;
    const x = Math.min(this.w, Math.max(0, ratio * this.w));

    let best = this.plotted[0];
    for (const p of this.plotted) {
      if (Math.abs(p.x - x) < Math.abs(best.x - x)) {
        best = p;
      }
    }
    this.hover = best;
  }

  onLeave(): void {
    this.hover = null;
  }

  /** Bàn phím: cùng một thông tin như rê chuột. */
  onFocusPoint(p: Plotted): void {
    this.hover = p;
  }

  toggleTable(): void {
    this.showTable = !this.showTable;
  }

  /** Vị trí chú giải tính theo phần trăm, để nó không tràn khỏi hai mép. */
  tipLeft(p: Plotted): string {
    return Math.min(85, Math.max(15, p.x / this.w * 100)) + '%';
  }

  /** Điểm nằm sát trần thì lật chú giải xuống dưới điểm, khỏi đè lên tiêu đề. */
  tipBelow(p: Plotted): boolean {
    return p.y / this.h < .32;
  }
}
