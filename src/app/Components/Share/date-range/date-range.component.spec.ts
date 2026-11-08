// Khoảng ngày dùng chung: đổi ô là báo về màn cha, khoảng ngược thì hiện dòng nhắc.

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';

import {DateRangeComponent} from './date-range.component';

describe('DateRangeComponent', () => {

  let fixture: ComponentFixture<DateRangeComponent>;
  let component: DateRangeComponent;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DateRangeComponent, TranslateModule.forRoot()]
    });
    fixture = TestBed.createComponent(DateRangeComponent);
    component = fixture.componentInstance;
    component.label = 'common.filterCreated';
    host = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('gõ ô "từ" thì báo fromChange rồi changed, theo đúng thứ tự màn cha cần', async () => {
    const seen: string[] = [];
    component.fromChange.subscribe(value => seen.push('from:' + value));
    component.changed.subscribe(() => seen.push('changed'));

    const input = host.querySelectorAll('input')[0] as HTMLInputElement;
    input.value = '2026-11-01';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));

    expect(seen).toEqual(['from:2026-11-01', 'changed']);
  });

  it('khoảng ngược thì hiện dòng nhắc role=alert; khoảng một ngày thì không', () => {
    component.from = '2026-11-09';
    component.to = '2026-11-08';
    fixture.detectChanges();
    expect(host.querySelector('.range-bad[role="alert"]')).not.toBeNull();

    component.from = '2026-11-08';
    fixture.detectChanges();
    expect(host.querySelector('.range-bad')).toBeNull();
  });

  it('ô "tới" không cho chọn trước ngày "từ", và nhãn đọc được cho trình đọc màn hình', () => {
    component.from = '2026-11-01';
    fixture.detectChanges();
    const [from, to] = Array.from(host.querySelectorAll('input')) as HTMLInputElement[];

    expect(to.min).toBe('2026-11-01');
    expect(from.getAttribute('aria-label')).toContain('common.rangeFrom');
    expect(to.getAttribute('aria-label')).toContain('common.rangeTo');
  });
});
