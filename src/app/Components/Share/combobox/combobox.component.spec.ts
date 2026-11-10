import {Component} from '@angular/core';
import {ComponentFixture, TestBed, fakeAsync, tick} from '@angular/core/testing';
import {FormsModule} from '@angular/forms';
import {TranslateModule} from '@ngx-translate/core';
import {ComboOption, ComboOptionCache, ComboboxComponent, foldText} from './combobox.component';

@Component({
  standalone: true,
  imports: [ComboboxComponent, FormsModule],
  template: `
    <app-combobox name="city" inputId="city" [options]="options" [(ngModel)]="model"
                  [disabled]="off" (changed)="seen.push({event: $event, model: model})"></app-combobox>
    <button type="button" id="outside">outside</button>`
})
class HostComponent {
  options: ComboOption[] = [
    {value: null, label: 'Tất cả'},
    {value: 1, label: 'Hà Nội'},
    {value: 2, label: 'Đà Nẵng', disabled: true},
    {value: 3, label: 'Hồ Chí Minh'},
    {value: 4, label: 'Huế'}
  ];
  model: number | null = 1;
  off = false;
  seen: {event: unknown; model: unknown}[] = [];
}

describe('ComboboxComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let input: HTMLInputElement;

  function key(name: string, extra: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {key: name, bubbles: true, cancelable: true, ...extra});
    input.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  }

  function type(text: string): void {
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function optionTexts(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('[role="option"]'))
      .map(el => (el as HTMLElement).textContent!.trim());
  }

  function combo(): ComboboxComponent {
    return fixture.debugElement.children[0].componentInstance as ComboboxComponent;
  }

  beforeEach(fakeAsync(() => {
    TestBed.configureTestingModule({imports: [HostComponent, TranslateModule.forRoot()]});
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('input[role="combobox"]');
  }));

  it('mang đủ thuộc tính ARIA và hiện nhãn đã chọn khi đóng', () => {
    expect(input.id).toBe('city');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.getAttribute('aria-autocomplete')).toBe('list');
    expect(input.value).toBe('Hà Nội');

    key('ArrowDown');
    const list = fixture.nativeElement.querySelector('[role="listbox"]') as HTMLElement;
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(input.getAttribute('aria-controls')).toBe(list.id);
    // Mở ra sáng đúng mục đang chọn.
    const active = document.getElementById(input.getAttribute('aria-activedescendant')!)!;
    expect(active.textContent!.trim()).toBe('Hà Nội');
    expect(active.getAttribute('aria-selected')).toBe('true');
  });

  it('lọc không phân biệt hoa thường và dấu, cả chữ đ', () => {
    expect(foldText('Đà Nẵng')).toBe('da nang');

    type('ha noi');
    expect(optionTexts()).toEqual(['Hà Nội']);

    type('DA');
    expect(optionTexts()).toEqual(['Đà Nẵng']);

    type('h');
    expect(optionTexts()).toEqual(['Hà Nội', 'Hồ Chí Minh', 'Huế']);

    type('zzz');
    expect(optionTexts()).toEqual([]);
    expect(fixture.nativeElement.querySelector('.cb-empty').textContent.trim()).toBe('combobox.empty');
  });

  it('chọn bằng bàn phím: mũi tên, Home/End, Enter cập nhật ngModel rồi mới bắn changed', fakeAsync(() => {
    key('ArrowDown'); // mở, đang ở Hà Nội
    key('ArrowDown'); // bỏ qua Đà Nẵng (bị khoá) → Hồ Chí Minh
    let active = document.getElementById(input.getAttribute('aria-activedescendant')!)!;
    expect(active.textContent!.trim()).toBe('Hồ Chí Minh');

    key('End');
    active = document.getElementById(input.getAttribute('aria-activedescendant')!)!;
    expect(active.textContent!.trim()).toBe('Huế');

    key('Home');
    active = document.getElementById(input.getAttribute('aria-activedescendant')!)!;
    expect(active.textContent!.trim()).toBe('Tất cả');

    key('ArrowDown');
    key('ArrowDown');
    const enter = key('Enter');
    tick();
    fixture.detectChanges();

    expect(enter.defaultPrevented).toBeTrue();
    expect(host.model).toBe(3);
    expect(host.seen).toEqual([{event: 3, model: 3}]);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.value).toBe('Hồ Chí Minh');
  }));

  it('gõ để lọc rồi Enter chọn mục đầu tiên còn lại', fakeAsync(() => {
    type('hue');
    key('Enter');
    tick();
    expect(host.model).toBe(4);
  }));

  it('Escape đóng, trả lại nhãn cũ, không đổi giá trị và không lan ra ngoài', fakeAsync(() => {
    let reachedDocument = false;
    const listener = () => reachedDocument = true;
    type('ho chi');
    key('ArrowDown');
    document.addEventListener('keydown', listener);
    const escape = key('Escape');
    tick();
    document.removeEventListener('keydown', listener);

    expect(escape.defaultPrevented).toBeTrue();
    expect(reachedDocument).toBeFalse();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.value).toBe('Hà Nội');
    expect(host.model).toBe(1);
    expect(host.seen).toEqual([]);
  }));

  it('Tab và bấm ra ngoài đóng danh sách mà giữ nguyên giá trị', fakeAsync(() => {
    key('ArrowDown');
    key('ArrowDown');
    key('Tab');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(host.model).toBe(1);

    key('ArrowDown');
    fixture.nativeElement.querySelector('#outside')
      .dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
    fixture.detectChanges();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(host.model).toBe(1);
  }));

  it('mục bị khoá không chọn được bằng chuột', fakeAsync(() => {
    key('ArrowDown');
    const disabled = Array.from(fixture.nativeElement.querySelectorAll('[role="option"]'))
      .find(el => (el as HTMLElement).textContent!.includes('Đà Nẵng')) as HTMLElement;
    expect(disabled.getAttribute('aria-disabled')).toBe('true');
    disabled.click();
    fixture.detectChanges();
    tick();
    expect(host.model).toBe(1);
    expect(host.seen).toEqual([]);
  }));

  it('chọn bằng chuột, và giá trị null là một lựa chọn bình thường', fakeAsync(() => {
    input.click();
    fixture.detectChanges();
    const all = fixture.nativeElement.querySelector('[role="option"]') as HTMLElement;
    expect(all.textContent!.trim()).toBe('Tất cả');
    all.click();
    fixture.detectChanges();
    tick();

    expect(host.model).toBeNull();
    expect(host.seen).toEqual([{event: null, model: null}]);
    expect(input.value).toBe('Tất cả');
  }));

  it('ngModel từ ngoài vào đổi nhãn; kiểu giá trị giữ nguyên (so bằng ===)', fakeAsync(() => {
    host.model = 3;
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    expect(input.value).toBe('Hồ Chí Minh');

    // '3' là chuỗi, không khớp số 3.
    (host as {model: unknown}).model = '3';
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    expect(input.value).toBe('');
  }));

  it('[disabled] khoá ô nhập và không mở được', fakeAsync(() => {
    host.off = true;
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    expect(input.disabled).toBeTrue();
    combo().openList();
    expect(combo().open).toBeFalse();
  }));

  it('searchable=false: không gõ được nhưng vẫn chọn bằng phím', () => {
    combo().searchable = false;
    fixture.detectChanges();
    expect(input.readOnly).toBeTrue();
    key(' ');
    expect(combo().open).toBeTrue();
    key('ArrowDown');
    key('Enter');
    expect(host.seen.length).toBe(1);
    expect(combo().value).toBe(3);
  });

  it('hiện tiêu đề nhóm khi option có group', () => {
    host.options = [
      {value: 'a', label: 'Một', group: 'Nhóm 1'},
      {value: 'b', label: 'Hai', group: 'Nhóm 1'},
      {value: 'c', label: 'Ba', group: 'Nhóm 2'}
    ];
    fixture.detectChanges();
    key('ArrowDown');
    const headers = Array.from(fixture.nativeElement.querySelectorAll('.cb-group'))
      .map(el => (el as HTMLElement).textContent!.trim());
    expect(headers).toEqual(['Nhóm 1', 'Nhóm 2']);
  });

  it('ComboOptionCache giữ mảng cũ khi nội dung không đổi', () => {
    const cache = new ComboOptionCache();
    const first = cache.get([{value: 1, label: 'A'}]);
    expect(cache.get([{value: 1, label: 'A'}])).toBe(first);
    expect(cache.get([{value: 1, label: 'B'}])).not.toBe(first);
  });
});
