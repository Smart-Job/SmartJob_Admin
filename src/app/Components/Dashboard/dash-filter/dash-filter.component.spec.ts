// Bộ lọc trang tổng quan: khoảng tự chọn kiểm theo đúng luật backend và nói
// lý do ngay trên màn; mốc có sẵn và gộp ngày/tháng báo ngược lên màn cha.

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';

import {DEFAULT_FILTER, DashFilter, queryOf, rangeError, shiftDay} from '../../../Models/dashboard';
import {DashFilterComponent} from './dash-filter.component';

describe('DashFilterComponent', () => {

  let fixture: ComponentFixture<DashFilterComponent>;
  let component: DashFilterComponent;
  let emitted: DashFilter[];

  beforeEach(() => {
    TestBed.configureTestingModule({imports: [DashFilterComponent, TranslateModule.forRoot()]});
    fixture = TestBed.createComponent(DashFilterComponent);
    component = fixture.componentInstance;
    component.filter = {...DEFAULT_FILTER};
    emitted = [];
    component.filterChange.subscribe(f => emitted.push(f));
    fixture.detectChanges();
  });

  function applyRange(from: string, to: string): void {
    component.openCustom();
    component.draftFrom = from;
    component.draftTo = to;
    component.apply();
    fixture.detectChanges();
  }

  it('khoảng ngược, quá hôm nay hay quá 366 ngày thì hiện lý do và không đổi bộ lọc', () => {
    const today = component.today;

    applyRange(today, shiftDay(today, -1));
    expect(component.error).toBe('dash.range.reversed');
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('dash.range.reversed');

    applyRange(shiftDay(today, -3), shiftDay(today, 1));
    expect(component.error).toBe('dash.range.future');

    applyRange(shiftDay(today, -366), today);
    expect(component.error).toBe('dash.range.tooLong');

    applyRange('', today);
    expect(component.error).toBe('dash.range.required');

    expect(emitted.length).toBe(0);
  });

  it('đúng 366 ngày tính cả hai đầu thì hợp lệ và giữ cách gộp đang chọn', () => {
    const today = component.today;
    component.filter = {...DEFAULT_FILTER, groupBy: 'MONTH'};
    applyRange(shiftDay(today, -365), today);

    expect(component.error).toBeNull();
    expect(emitted).toEqual([{days: null, from: shiftDay(today, -365), to: today, groupBy: 'MONTH'}]);
  });

  it('mốc 90 ngày chuyển sang gộp theo tháng; các nút mang aria-pressed', () => {
    const chips: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('.chip'));
    expect(chips[1].getAttribute('aria-pressed')).toBe('true');

    chips[2].click();
    expect(emitted[0]).toEqual({days: 90, from: '', to: '', groupBy: 'MONTH'});
  });

  it('queryOf: mốc 30 ngày chỉ gửi groupBy; khoảng tự chọn gửi nguyên ngày', () => {
    expect(queryOf({...DEFAULT_FILTER, groupBy: 'MONTH'})).toEqual({groupBy: 'MONTH'});
    expect(queryOf({days: null, from: '2026-10-01', to: '2026-10-31', groupBy: 'DAY'}))
      .toEqual({from: '2026-10-01', to: '2026-10-31', groupBy: 'DAY'});
    expect(queryOf({days: 7, from: '', to: '', groupBy: 'DAY'}, '2026-11-09'))
      .toEqual({from: '2026-11-03', to: '2026-11-09', groupBy: 'DAY'});
  });

  it('rangeError: ngày không có thật bị chặn', () => {
    expect(rangeError('2026-02-30', '2026-03-01', '2026-11-09')).toBe('dash.range.invalid');
    expect(rangeError('2026-10-01', '2026-10-31', '2026-11-09')).toBeNull();
  });
});
