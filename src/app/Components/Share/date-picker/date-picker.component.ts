// Ô chọn ngày tự vẽ, thay cho <input type="date"> trên mọi màn.
//
//   <app-date-picker [(value)]="expireDate" [min]="today"></app-date-picker>
//   <app-date-picker name="from" [(ngModel)]="from" [max]="today"></app-date-picker>
//   <app-date-picker mode="datetime" [(value)]="at"></app-date-picker>
//   <app-date-picker mode="month" [(value)]="month"></app-date-picker>
//
// Vì sao không dùng ô gốc: <input type="date"> hiện theo locale của TRÌNH DUYỆT,
// nên cùng một ngày ra 11/09/2026 ở máy en-US và 09/11/2026 ở máy vi-VN, đổi
// ngôn ngữ trong app cũng không đổi được. Ô này luôn hiện ngày/tháng/năm.
//
// Giá trị giữ đúng dạng ô gốc trả về, nên thay vào là xong, không phải sửa chỗ
// gửi đi:
//   date      'yyyy-MM-dd'        hiện dd/MM/yyyy
//   datetime  'yyyy-MM-ddTHH:mm'  hiện dd/MM/yyyy HH:mm
//   month     'yyyy-MM'           hiện MM/yyyy
//
// Dùng được cả [(value)] lẫn ControlValueAccessor ([(ngModel)], name, [disabled]).
// Cùng API với bản của cổng doanh nghiệp (SmartJob_FE - Company), thêm `max`,
// `mode`, `inputId`, `ariaLabel` và output `changed`.

import {CommonModule} from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  forwardRef
} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {Subscription} from 'rxjs';
import {displayDate} from '../../../Models/dateFormat';
import {ComboOption, ComboboxComponent} from '../combobox/combobox.component';

export type DatePickerMode = 'date' | 'datetime' | 'month';

/** Một ô trong lưới. `key` rỗng là ô đệm đầu tháng. */
export interface PickerCell {
  key: string;
  text: string;
  disabled: boolean;
  today: boolean;
}

const PANEL_WIDTH = 288;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [CommonModule, TranslateModule, ComboboxComponent],
  templateUrl: './date-picker.component.html',
  styleUrl: './date-picker.component.scss',
  providers: [{provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DatePickerComponent), multi: true}]
})
export class DatePickerComponent implements OnInit, OnChanges, OnDestroy, ControlValueAccessor {

  /** 'yyyy-MM-dd' | 'yyyy-MM-ddTHH:mm' | 'yyyy-MM' tuỳ `mode`. Rỗng là chưa chọn. */
  @Input() value: string = '';
  @Output() valueChange = new EventEmitter<string>();
  /** Bắn SAU khi giá trị mới đã về màn cha (cả value lẫn ngModel) — dùng để tìm lại ngay. */
  @Output() changed = new EventEmitter<string>();

  /** Cận dưới/trên, cùng dạng với `value`. So theo phần ngày (hoặc tháng). */
  @Input() min: string | null = '';
  @Input() max: string | null = '';
  @Input() placeholder: string = '';
  /** id của nút, để <label for> trỏ vào. */
  @Input() inputId: string | null = null;
  /** Tên đọc cho trình đọc màn hình. Bỏ trống thì dùng placeholder. */
  @Input() ariaLabel: string = '';
  @Input() mode: DatePickerMode = 'date';
  @Input() disabled: boolean = false;
  /** Gắn aria-invalid lên nút khi màn cha báo lỗi. */
  @Input() invalid: boolean = false;
  @Input() describedBy: string | null = null;

  @ViewChild('trigger') trigger?: ElementRef<HTMLButtonElement>;

  open: boolean = false;
  /** Bảng mở sát mép phải của nút khi bên phải không đủ chỗ. */
  alignEnd: boolean = false;

  /** Tháng/năm đang XEM, không phải tháng của giá trị đã chọn. */
  viewYear: number = new Date().getFullYear();
  viewMonth: number = new Date().getMonth();

  weekdays: string[] = [];
  heading: string = '';
  cells: PickerCell[] = [];

  readonly hours: string[] = Array.from({length: 24}, (_, i) => pad(i));
  readonly minutes: string[] = Array.from({length: 60}, (_, i) => pad(i));
  readonly hourOptions: ComboOption[] = this.hours.map(h => ({value: h, label: h}));
  readonly minuteOptions: ComboOption[] = this.minutes.map(m => ({value: m, label: m}));

  private langChange?: Subscription;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor(private translate: TranslateService,
              private host: ElementRef<HTMLElement>,
              private cdr: ChangeDetectorRef) {
  }

  ngOnInit(): void {
    this.jumpToValue();
    this.rebuild();
    // Tên tháng và thứ đi theo ngôn ngữ của app.
    this.langChange = this.translate.onLangChange.subscribe(() => {
      this.rebuild();
      this.cdr.markForCheck();
    });
  }

  ngOnChanges(): void {
    // min/max đổi thì ô bị khoá cũng đổi.
    this.rebuild();
  }

  ngOnDestroy(): void {
    this.langChange?.unsubscribe();
  }

  /* ---------- ControlValueAccessor ---------- */

  writeValue(value: string | null): void {
    this.value = value ?? '';
    this.jumpToValue();
    this.rebuild();
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    if (disabled) {
      this.open = false;
    }
    this.cdr.markForCheck();
  }

  /* ---------- Hiện ---------- */

  /** Chữ trên nút: luôn dd/MM/yyyy (HH:mm) hoặc MM/yyyy, không theo locale. */
  get label(): string {
    return this.value ? displayDate(this.value, this.mode) || this.value : '';
  }

  get datePart(): string {
    return this.mode === 'month' ? this.value.slice(0, 7) : this.value.slice(0, 10);
  }

  get hour(): string {
    return this.mode === 'datetime' && this.value.length >= 16 ? this.value.slice(11, 13) : '00';
  }

  get minute(): string {
    return this.mode === 'datetime' && this.value.length >= 16 ? this.value.slice(14, 16) : '00';
  }

  /** Tên đọc của một ô: ngày đầy đủ dd/MM/yyyy (hoặc MM/yyyy), không chỉ con số. */
  cellLabel(cell: PickerCell): string {
    return displayDate(cell.key, this.mode === 'month' ? 'month' : 'date');
  }

  get triggerLabel(): string {
    const name = this.ariaLabel || this.placeholder || this.translate.instant('datePicker.open');
    return this.value ? `${name}: ${this.label}` : name;
  }

  /* ---------- Mở / đóng ---------- */

  toggle(): void {
    if (this.disabled) {
      return;
    }
    if (this.open) {
      this.close(false);
      return;
    }
    this.jumpToValue();
    this.rebuild();
    this.alignEnd = this.shouldAlignEnd();
    this.open = true;
    // Đưa tiêu điểm vào ngày đang chọn (hoặc hôm nay) cho người dùng bàn phím.
    setTimeout(() => this.focusCell(this.datePart || this.todayKey()));
  }

  close(refocus: boolean = true): void {
    if (!this.open) {
      return;
    }
    this.open = false;
    this.onTouched();
    if (refocus) {
      this.trigger?.nativeElement.focus();
    }
  }

  /** Bấm ra ngoài thì đóng. Đọc theo composedPath vì ô vừa bấm có thể đã bị vẽ lại. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.open) {
      return;
    }
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    const inside = path.length
      ? path.includes(this.host.nativeElement)
      : this.host.nativeElement.contains(event.target as Node);
    if (!inside) {
      this.close(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close(true);
  }

  /* ---------- Chọn ---------- */

  choose(cell: PickerCell): void {
    if (!cell.key || cell.disabled) {
      return;
    }
    if (this.mode === 'datetime') {
      // Giữ giờ đang chọn; bảng vẫn mở để chỉnh giờ.
      this.commit(`${cell.key}T${this.hour}:${this.minute}`);
      this.rebuild();
      return;
    }
    this.commit(cell.key);
    this.close(true);
  }

  setTime(part: 'hour' | 'minute', value: unknown): void {
    const raw = value as string;
    const day = this.datePart || this.todayKey();
    const hour = part === 'hour' ? raw : this.hour;
    const minute = part === 'minute' ? raw : this.minute;
    this.commit(`${day}T${hour}:${minute}`);
    this.rebuild();
  }

  /** Hôm nay (hoặc tháng này): nhảy tới, và chọn luôn nếu nằm trong khoảng cho phép. */
  goToday(): void {
    const now = new Date();
    this.viewYear = now.getFullYear();
    this.viewMonth = now.getMonth();
    const key = this.mode === 'month' ? this.todayKey().slice(0, 7) : this.todayKey();
    if (this.isAllowed(key)) {
      if (this.mode === 'datetime') {
        this.commit(`${key}T${pad(now.getHours())}:${pad(now.getMinutes())}`);
      } else {
        this.commit(key);
        this.rebuild();
        this.close(true);
        return;
      }
    }
    this.rebuild();
  }

  clear(): void {
    this.commit('');
    this.rebuild();
    this.close(true);
  }

  /** Lùi/tới một tháng (một năm ở chế độ tháng). */
  shift(step: number): void {
    if (this.mode === 'month') {
      this.viewYear += step;
    } else {
      const moved = new Date(this.viewYear, this.viewMonth + step, 1);
      this.viewYear = moved.getFullYear();
      this.viewMonth = moved.getMonth();
    }
    this.rebuild();
  }

  /** Mũi tên di chuyển trong lưới; sang tháng khác thì tự lật trang. */
  onGridKey(event: KeyboardEvent, cell: PickerCell): void {
    const delta = this.mode === 'month'
      ? ({ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3} as Record<string, number>)[event.key]
      : ({ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7} as Record<string, number>)[event.key];
    if (!delta || !cell.key) {
      return;
    }
    event.preventDefault();
    let next: string;
    if (this.mode === 'month') {
      const [y, m] = cell.key.split('-').map(Number);
      const moved = new Date(y, m - 1 + delta, 1);
      next = `${moved.getFullYear()}-${pad(moved.getMonth() + 1)}`;
      if (moved.getFullYear() !== this.viewYear) {
        this.viewYear = moved.getFullYear();
        this.rebuild();
      }
    } else {
      const [y, m, d] = cell.key.split('-').map(Number);
      const moved = new Date(y, m - 1, d + delta);
      next = this.toKey(moved);
      if (moved.getMonth() !== this.viewMonth || moved.getFullYear() !== this.viewYear) {
        this.viewYear = moved.getFullYear();
        this.viewMonth = moved.getMonth();
        this.rebuild();
      }
    }
    this.cdr.detectChanges();
    this.focusCell(next);
  }

  /* ---------- Dựng lưới ---------- */

  private rebuild(): void {
    const locale = this.locale();
    if (this.mode === 'month') {
      this.heading = String(this.viewYear);
      this.weekdays = [];
      const todayMonth = this.todayKey().slice(0, 7);
      this.cells = Array.from({length: 12}, (_, i) => {
        const key = `${this.viewYear}-${pad(i + 1)}`;
        return {
          key,
          text: new Date(this.viewYear, i, 1).toLocaleDateString(locale, {month: 'short'}),
          disabled: !this.isAllowed(key),
          today: key === todayMonth
        };
      });
      return;
    }

    // Tên tháng/thứ chỉ là tiêu đề của bảng; ngày đã chọn thì luôn hiện bằng số.
    this.heading = new Date(this.viewYear, this.viewMonth, 1)
      .toLocaleDateString(locale, {month: 'long', year: 'numeric'});
    // Tuần bắt đầu từ thứ Hai. 05/01/1970 là một thứ Hai.
    this.weekdays = [0, 1, 2, 3, 4, 5, 6].map(i =>
      new Date(1970, 0, 5 + i).toLocaleDateString(locale, {weekday: 'short'}));

    const first = new Date(this.viewYear, this.viewMonth, 1);
    const lead = (first.getDay() + 6) % 7;
    const total = new Date(this.viewYear, this.viewMonth + 1, 0).getDate();
    const todayKey = this.todayKey();

    const cells: PickerCell[] = [];
    for (let i = 0; i < lead; i++) {
      cells.push({key: '', text: '', disabled: true, today: false});
    }
    for (let day = 1; day <= total; day++) {
      const key = `${this.viewYear}-${pad(this.viewMonth + 1)}-${pad(day)}`;
      cells.push({key, text: String(day), disabled: !this.isAllowed(key), today: key === todayKey});
    }
    this.cells = cells;
  }

  /** So chuỗi được vì cùng dạng yyyy-MM(-dd); min/max cắt về đúng độ dài của key. */
  isAllowed(key: string): boolean {
    const min = (this.min ?? '').slice(0, key.length);
    const max = (this.max ?? '').slice(0, key.length);
    return !(min && key < min) && !(max && key > max);
  }

  private jumpToValue(): void {
    const part = this.datePart;
    const match = /^(\d{4})-(\d{2})/.exec(part);
    if (match) {
      this.viewYear = Number(match[1]);
      this.viewMonth = Number(match[2]) - 1;
    }
  }

  private commit(next: string): void {
    this.value = next;
    this.valueChange.emit(next);
    this.onChange(next);
    this.changed.emit(next);
  }

  private focusCell(key: string): void {
    const root = this.host.nativeElement;
    const target = root.querySelector<HTMLButtonElement>(`.dp-cell[data-key="${key}"]:not(:disabled)`)
      ?? root.querySelector<HTMLButtonElement>('.dp-cell:not(:disabled)');
    target?.focus();
  }

  private shouldAlignEnd(): boolean {
    const button = this.trigger?.nativeElement;
    if (!button || typeof window === 'undefined') {
      return false;
    }
    const box = button.getBoundingClientRect();
    return box.left + PANEL_WIDTH > window.innerWidth - 8 && box.right - PANEL_WIDTH >= 8;
  }

  private locale(): string {
    return this.translate.currentLang || this.translate.defaultLang || 'vi';
  }

  /** Theo giờ MÁY, không qua toISOString (đổi sang UTC sẽ lùi một ngày ở múi dương). */
  private todayKey(): string {
    return this.toKey(new Date());
  }

  private toKey(date: Date): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
}
