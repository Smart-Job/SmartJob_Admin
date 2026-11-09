// Biểu đồ đường cho một chuỗi thời gian.
//
// Tự dựng bằng SVG, không kéo thư viện: cả trang chỉ cần một dạng biểu đồ, mà
// thư viện nhỏ nhất cũng nặng hơn phần mã này nhiều lần.
//
// Quy ước đồ hoạ (theo hướng dẫn trực quan hoá):
// - MỘT chuỗi nên KHÔNG có khung chú giải màu; tiêu đề đã nói đang vẽ gì
// - đường 2px, điểm cuối >= 8px có vành nền 2px
// - lưới là nét liền mảnh một bậc so với nền, không nét đứt
// - nhãn số chỉ đặt ở điểm cuối và điểm cao nhất, không rải khắp
// - có thanh dò dọc bám theo con trỏ, và bảng số thay thế cho ai không rê chuột

import {CommonModule} from '@angular/common';
import {Component, Input, OnChanges} from '@angular/core';
import {TranslateModule} from '@ngx-translate/core';
import {SeriesPoint} from '../../../Models/dashboard';

/** Một điểm đã quy đổi sang toạ độ trong hệ 0..100 của viewBox. */
interface Plotted {
  x: number;
  y: number;
  count: number;
  label: string;
  /** Chỉ số gốc, để bảng số và thanh dò khớp nhau. */
  i: number;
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

  /** Nhãn trục dọc: tiền thì viết gọn ("1,5 Tr ₫") vì cột trục hẹp. */
  axisFmt(value: number): string {
    if (!this.money) {
      return value.toLocaleString('vi-VN');
    }
    return new Intl.NumberFormat('vi-VN', {notation: 'compact', maximumFractionDigits: 1}).format(value) + ' ₫';
  }

  /** Hệ toạ độ trong của SVG. Chiều cao thật do CSS quyết. */
  readonly w = 100;
  readonly h = 34;
  /** Chừa chỗ cho nhãn số ở trên và nhãn ngày ở dưới. */
  private readonly padTop = 5;
  private readonly padBottom = 4;

  plotted: Plotted[] = [];
  line: string = '';
  area: string = '';
  max: number = 0;
  total: number = 0;

  /** Điểm đang được dò. null là chưa rê vào. */
  hover: Plotted | null = null;

  /** Bật bảng số thay cho biểu đồ. */
  showTable: boolean = false;

  /** Vài mốc ngày để đặt dưới trục, không in hết mọi cột. */
  ticks: Plotted[] = [];
  /** Nhãn số chỉ ở điểm cuối và điểm cao nhất. */
  peak: Plotted | null = null;
  last: Plotted | null = null;

  ngOnChanges(): void {
    this.build();
  }

  private build(): void {
    const raw = Array.isArray(this.points) ? this.points : [];
    this.total = raw.reduce((sum, p) => sum + (p.count ?? 0), 0);

    if (!raw.length) {
      this.plotted = [];
      this.line = '';
      this.area = '';
      this.max = 0;
      this.ticks = [];
      this.peak = null;
      this.last = null;
      this.hover = null;
      return;
    }

    // Trần của trục: ít nhất 1 để chuỗi toàn số 0 vẫn vẽ ra một đường đáy
    // thẳng, chứ không chia cho 0.
    const peakCount = Math.max(1, ...raw.map(p => p.count ?? 0));
    this.max = peakCount;

    const usable = this.h - this.padTop - this.padBottom;
    const step = raw.length > 1 ? this.w / (raw.length - 1) : 0;

    this.plotted = raw.map((p, i) => {
      const count = p.count ?? 0;
      return {
        i,
        count,
        label: p.bucketStart,
        x: raw.length > 1 ? i * step : this.w / 2,
        y: this.padTop + usable - (count / peakCount) * usable
      };
    });

    this.line = this.plotted.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(2) + ' ' + p.y.toFixed(2))
      .join(' ');

    // Vùng tô: đóng xuống đáy để thành một dải loang nhạt.
    const base = this.h - this.padBottom;
    this.area = this.line
      + ' L' + this.plotted[this.plotted.length - 1].x.toFixed(2) + ' ' + base
      + ' L' + this.plotted[0].x.toFixed(2) + ' ' + base + ' Z';

    this.peak = this.plotted.reduce((a, b) => (b.count > a.count ? b : a), this.plotted[0]);
    this.last = this.plotted[this.plotted.length - 1];
    // Trùng nhau thì chỉ giữ nhãn ở điểm cuối, khỏi in hai số lên một chỗ.
    if (this.peak && this.last && this.peak.i === this.last.i) {
      this.peak = null;
    }

    this.ticks = this.pickTicks();
    this.hover = null;
  }

  /** Lấy tối đa 5 mốc, luôn có đầu và cuối. */
  private pickTicks(): Plotted[] {
    const n = this.plotted.length;
    if (n <= 5) {
      return this.plotted;
    }
    const want = 5;
    const stride = (n - 1) / (want - 1);
    const picked: Plotted[] = [];
    for (let k = 0; k < want; k++) {
      picked.push(this.plotted[Math.round(k * stride)]);
    }
    return picked;
  }

  /** Ba đường lưới ngang: đáy, giữa, trần. */
  get gridLines(): number[] {
    const usable = this.h - this.padTop - this.padBottom;
    return [0, 0.5, 1].map(f => this.padTop + usable - f * usable);
  }

  /** Giá trị ứng với mỗi đường lưới, để đặt nhãn trục dọc. */
  get gridValues(): number[] {
    return [0, 0.5, 1].map(f => Math.round(f * this.max));
  }

  get baseY(): number {
    return this.h - this.padBottom;
  }

  /* ---------- Dò theo con trỏ ---------- */

  /**
   * Bắt điểm gần nhất theo trục ngang.
   *
   * Người đọc nhắm vào một NGÀY, không nhắm vào đường 2px — nên vùng bắt là cả
   * chiều cao khung, và chỉ cần gần nhất theo x.
   */
  onMove(event: MouseEvent): void {
    const host = event.currentTarget as SVGElement | null;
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
    return Math.min(88, Math.max(12, p.x)) + '%';
  }
}
