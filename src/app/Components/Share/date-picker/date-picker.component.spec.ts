// Ô chọn ngày: luôn hiện dd/MM/yyyy dù ngôn ngữ nào, giữ giá trị 'yyyy-MM-dd'
// cho chỗ gửi đi, chạy được với [(ngModel)] và tôn trọng min/max.

import {Component} from '@angular/core';
import {ComponentFixture, TestBed, fakeAsync, tick} from '@angular/core/testing';
import {FormsModule} from '@angular/forms';
import {By} from '@angular/platform-browser';
import {TranslateModule, TranslateService} from '@ngx-translate/core';

import {DatePickerComponent} from './date-picker.component';

@Component({
  standalone: true,
  imports: [FormsModule, DatePickerComponent],
  template: `
    <app-date-picker name="day" [(ngModel)]="day" [disabled]="off" inputId="pick-day"
                     (changed)="seen.push($event)"></app-date-picker>`
})
class HostComponent {
  day: string = '2026-11-09';
  off: boolean = false;
  seen: string[] = [];
}

describe('DatePickerComponent', () => {

  describe('đứng riêng', () => {
    let fixture: ComponentFixture<DatePickerComponent>;
    let picker: DatePickerComponent;
    let el: HTMLElement;

    beforeEach(() => {
      TestBed.configureTestingModule({imports: [DatePickerComponent, TranslateModule.forRoot()]});
      fixture = TestBed.createComponent(DatePickerComponent);
      picker = fixture.componentInstance;
      el = fixture.nativeElement;
    });

    const trigger = () => el.querySelector('.dp-trigger') as HTMLButtonElement;

    it('hiện dd/MM/yyyy cho cả tiếng Việt lẫn tiếng Anh', () => {
      picker.value = '2026-11-09';
      fixture.detectChanges();
      expect(trigger().textContent).toContain('09/11/2026');

      TestBed.inject(TranslateService).use('en');
      fixture.detectChanges();
      expect(trigger().textContent).toContain('09/11/2026');
      expect(trigger().textContent).not.toContain('11/09/2026');
    });

    it('datetime hiện dd/MM/yyyy HH:mm, month hiện MM/yyyy', () => {
      picker.mode = 'datetime';
      picker.value = '2026-11-09T07:05';
      fixture.detectChanges();
      expect(trigger().textContent).toContain('09/11/2026 07:05');

      picker.mode = 'month';
      picker.value = '2026-03';
      fixture.detectChanges();
      expect(trigger().textContent).toContain('03/2026');
    });

    it('nút có aria-label, id cho <label for>, và aria-expanded khi mở', () => {
      picker.inputId = 'x-from';
      picker.ariaLabel = 'Từ ngày';
      picker.value = '2026-11-09';
      fixture.detectChanges();
      expect(trigger().id).toBe('x-from');
      expect(trigger().getAttribute('aria-label')).toBe('Từ ngày: 09/11/2026');
      expect(trigger().getAttribute('aria-expanded')).toBe('false');

      trigger().click();
      fixture.detectChanges();
      expect(trigger().getAttribute('aria-expanded')).toBe('true');
      expect(el.querySelector('.dp-panel')).not.toBeNull();
    });

    it('chọn một ngày thì phát value dạng yyyy-MM-dd và đóng bảng', () => {
      const emitted: string[] = [];
      picker.valueChange.subscribe(v => emitted.push(v));
      picker.value = '2026-11-09';
      fixture.detectChanges();
      trigger().click();
      fixture.detectChanges();

      (el.querySelector('.dp-cell[data-key="2026-11-20"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(emitted).toEqual(['2026-11-20']);
      expect(el.querySelector('.dp-panel')).toBeNull();
      expect(trigger().textContent).toContain('20/11/2026');
    });

    it('lật tháng, Hôm nay và Xoá', () => {
      picker.value = '2026-01-15';
      fixture.detectChanges();
      trigger().click();
      fixture.detectChanges();

      picker.shift(-1);
      expect(picker.viewYear).toBe(2025);
      expect(picker.viewMonth).toBe(11);

      picker.goToday();
      const now = new Date();
      expect(picker.viewYear).toBe(now.getFullYear());
      expect(picker.viewMonth).toBe(now.getMonth());

      picker.clear();
      fixture.detectChanges();
      expect(picker.value).toBe('');
      expect(el.querySelector('.dp-panel')).toBeNull();
    });

    it('ngày ngoài min/max bị khoá', () => {
      picker.value = '2026-11-09';
      picker.min = '2026-11-05';
      picker.max = '2026-11-10';
      picker.ngOnChanges();
      fixture.detectChanges();
      trigger().click();
      fixture.detectChanges();

      const cell = (key: string) => el.querySelector(`.dp-cell[data-key="${key}"]`) as HTMLButtonElement;
      expect(cell('2026-11-04').disabled).toBeTrue();
      expect(cell('2026-11-05').disabled).toBeFalse();
      expect(cell('2026-11-10').disabled).toBeFalse();
      expect(cell('2026-11-11').disabled).toBeTrue();
    });

    it('Escape và bấm ra ngoài thì đóng', () => {
      fixture.detectChanges();
      trigger().click();
      fixture.detectChanges();
      document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
      fixture.detectChanges();
      expect(picker.open).toBeFalse();

      trigger().click();
      fixture.detectChanges();
      expect(picker.open).toBeTrue();
      document.body.click();
      fixture.detectChanges();
      expect(picker.open).toBeFalse();
    });

    it('datetime: chọn ngày giữ giờ, đổi giờ ra yyyy-MM-ddTHH:mm', () => {
      picker.mode = 'datetime';
      picker.value = '2026-11-09T08:30';
      fixture.detectChanges();
      picker.choose({key: '2026-11-12', text: '12', disabled: false, today: false});
      expect(picker.value).toBe('2026-11-12T08:30');
      picker.setTime('hour', '17');
      expect(picker.value).toBe('2026-11-12T17:30');
      picker.setTime('minute', '05');
      expect(picker.value).toBe('2026-11-12T17:05');
    });

    it('month: lưới 12 tháng, chọn ra yyyy-MM', () => {
      picker.mode = 'month';
      picker.value = '2026-03';
      fixture.detectChanges();
      trigger().click();
      fixture.detectChanges();
      expect(el.querySelectorAll('.dp-cell').length).toBe(12);
      (el.querySelector('.dp-cell[data-key="2026-07"]') as HTMLButtonElement).click();
      expect(picker.value).toBe('2026-07');
    });
  });

  describe('với ngModel', () => {
    it('ghi giá trị từ model, báo ngược về model, và [disabled] khoá nút', fakeAsync(() => {
      TestBed.configureTestingModule({imports: [HostComponent, TranslateModule.forRoot()]});
      const fixture = TestBed.createComponent(HostComponent);
      fixture.detectChanges();
      tick();
      fixture.detectChanges();

      const picker = fixture.debugElement.query(By.directive(DatePickerComponent)).componentInstance as DatePickerComponent;
      const button = fixture.nativeElement.querySelector('#pick-day') as HTMLButtonElement;
      expect(button.textContent).toContain('09/11/2026');

      picker.choose({key: '2026-11-01', text: '1', disabled: false, today: false});
      expect(fixture.componentInstance.day).toBe('2026-11-01');
      expect(fixture.componentInstance.seen).toEqual(['2026-11-01']);

      fixture.componentInstance.off = true;
      fixture.detectChanges();
      tick();
      fixture.detectChanges();
      expect(button.disabled).toBeTrue();
    }));
  });
});
