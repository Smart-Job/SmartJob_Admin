// Khoảng ngày dùng chung: đổi ô là báo về màn cha, khoảng ngược thì hiện dòng nhắc.

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {TranslateModule} from '@ngx-translate/core';

import {DatePickerComponent} from '../date-picker/date-picker.component';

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

  const pickers = () => fixture.debugElement.queryAll(By.directive(DatePickerComponent))
    .map(d => d.componentInstance as DatePickerComponent);

  it('chọn ngày ở ô "từ" thì báo fromChange rồi changed, theo đúng thứ tự màn cha cần', () => {
    const seen: string[] = [];
    component.fromChange.subscribe(value => seen.push('from:' + value));
    component.changed.subscribe(() => seen.push('changed'));

    const from = pickers()[0];
    from.viewYear = 2026;
    from.viewMonth = 10;
    from.choose({key: '2026-11-01', text: '1', disabled: false, today: false});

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
    const [from, to] = pickers();

    expect(to.min).toBe('2026-11-01');
    expect(to.isAllowed('2026-10-31')).toBeFalse();
    expect(to.isAllowed('2026-11-01')).toBeTrue();
    const [fromBtn, toBtn] = Array.from(host.querySelectorAll('.dp-trigger')) as HTMLButtonElement[];
    expect(fromBtn.getAttribute('aria-label')).toContain('common.rangeFrom');
    expect(toBtn.getAttribute('aria-label')).toContain('common.rangeTo');
    expect(from).toBeTruthy();
  });

  it('không còn ô <input type="date"> nào; ngày hiện dd/MM/yyyy', () => {
    component.from = '2026-11-01';
    fixture.detectChanges();
    expect(host.querySelector('input[type="date"]')).toBeNull();
    expect((host.querySelector('.dp-trigger') as HTMLElement).textContent).toContain('01/11/2026');
  });
});
