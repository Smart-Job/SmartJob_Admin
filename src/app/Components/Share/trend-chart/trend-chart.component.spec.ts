// Biểu đồ đường: trục chia số tròn, ngày hiện dd/MM/yyyy, có trạng thái trống.

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';

import {TrendChartComponent, niceAxis, niceStep} from './trend-chart.component';

describe('TrendChartComponent', () => {

  let fixture: ComponentFixture<TrendChartComponent>;
  let chart: TrendChartComponent;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({imports: [TrendChartComponent, TranslateModule.forRoot()]});
    fixture = TestBed.createComponent(TrendChartComponent);
    chart = fixture.componentInstance;
    el = fixture.nativeElement;
  });

  function draw(counts: number[], groupBy: 'DAY' | 'MONTH' = 'DAY'): void {
    chart.groupBy = groupBy;
    chart.points = counts.map((count, i) => ({
      bucketStart: groupBy === 'DAY' ? `2026-11-${String(i + 1).padStart(2, '0')}` : `2026-${String(i + 1).padStart(2, '0')}-01`,
      bucketEndExclusive: '',
      count
    }));
    chart.ngOnChanges();
    fixture.detectChanges();
  }

  it('niceStep / niceAxis chia trục theo số tròn, số lượng thì bước tối thiểu 1', () => {
    expect(niceStep(0.3)).toBe(0.5);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(180)).toBe(200);
    expect(niceAxis(7, true)).toEqual([0, 2, 4, 6, 8]);
    expect(niceAxis(1, true)).toEqual([0, 1]);
    expect(niceAxis(0, true)).toEqual([0, 1]);
    expect(niceAxis(1500000, false)).toEqual([0, 500000, 1000000, 1500000]);
  });

  it('nhãn trục ngang và bảng số dùng dd/MM/yyyy; gộp tháng dùng MM/yyyy', () => {
    draw([1, 4, 2, 0, 3, 5, 2]);
    const ticks = Array.from(el.querySelectorAll('.chart-ticks span')).map(s => s.textContent?.trim());
    expect(ticks[0]).toBe('01/11/2026');
    expect(ticks[ticks.length - 1]).toBe('07/11/2026');

    draw([3, 9], 'MONTH');
    const monthTicks = Array.from(el.querySelectorAll('.chart-ticks span')).map(s => s.textContent?.trim());
    expect(monthTicks).toEqual(['01/2026', '02/2026']);
  });

  it('rê/Tab vào một điểm thì chú giải hiện giá trị và ngày đầy đủ', () => {
    draw([1, 4, 2]);
    chart.onFocusPoint(chart.plotted[1]);
    fixture.detectChanges();
    const tip = el.querySelector('.tip') as HTMLElement;
    expect(tip.textContent).toContain('4');
    expect(tip.textContent).toContain('02/11/2026');
    expect((el.querySelectorAll('.hit')[1] as HTMLElement).getAttribute('aria-label')).toBe('02/11/2026: 4');
  });

  it('trục dọc có nhãn cho từng đường lưới', () => {
    draw([1, 7, 3]);
    const labels = Array.from(el.querySelectorAll('.chart-axis span')).map(s => s.textContent?.trim());
    expect(labels).toEqual(['0', '2', '4', '6', '8']);
  });

  it('không có mốc nào thì hiện trạng thái trống; toàn số 0 thì nói rõ', () => {
    draw([]);
    expect(el.querySelector('.chart-empty')).not.toBeNull();
    expect(el.querySelector('svg.chart-plot, .chart-plot')).toBeNull();

    draw([0, 0, 0]);
    expect(el.querySelector('.chart-empty')).toBeNull();
    expect(el.querySelector('.chart-zero')).not.toBeNull();
  });

  it('tiền: chú giải và tóm tắt ghi đồng', () => {
    chart.money = true;
    draw([1500000, 0]);
    expect(el.querySelector('.chart-summary')?.textContent?.replace(/\s/g, ' ')).toContain('1.500.000 ₫');
  });
});
