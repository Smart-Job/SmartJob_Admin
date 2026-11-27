// Ô chọn có gõ để lọc, thay cho ô chọn gốc của trình duyệt trên mọi màn.
//
//   <app-combobox [options]="sortOptions" [(ngModel)]="sortKey" name="sort"
//                 (changed)="onSearch()"></app-combobox>
//   <app-combobox [options]="hourOptions" [value]="hour" [searchable]="false"
//                 (changed)="setTime('hour', $event)"></app-combobox>
//
// Cùng API ở cả ba cổng (ứng viên, doanh nghiệp, quản trị).
//
// - Giá trị giữ nguyên kiểu (số, chuỗi, null) và so bằng ===. Một lựa chọn có
//   value null hoặc '' là lựa chọn bình thường, ví dụ "Tất cả".
// - ControlValueAccessor ([(ngModel)], name, [disabled]) và cả [(value)].
// - `changed` bắn SAU khi model đã đổi: dùng thay cho (change)/(ngModelChange).
// - Theo mẫu combobox của WAI-ARIA: ô nhập role="combobox", danh sách
//   role="listbox", tiêu điểm thật luôn ở ô nhập, mục đang sáng báo bằng
//   aria-activedescendant.
// - Bảng thả xuống dùng position: fixed nên không bị cắt trong hộp thoại hay
//   khung cuộn, và tự lật lên trên khi bên dưới không đủ chỗ.

import {CommonModule} from '@angular/common';
import {
  AfterViewChecked,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  forwardRef
} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {TranslateModule} from '@ngx-translate/core';

export interface ComboOption {
  value: unknown;
  label: string;
  disabled?: boolean;
  group?: string;
}

/** Một dòng trong bảng: mục chọn kèm vị trí gốc (để id ổn định khi lọc). */
interface ComboRow {
  option: ComboOption;
  index: number;
  header: string | null;
}

/** Bỏ dấu, về chữ thường: "Hà Nội" → "ha noi", "Đà Nẵng" → "da nang". */
export function foldText(text: string): string {
  return (text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

const PANEL_MAX_HEIGHT = 280;
const PANEL_GAP = 4;
const VIEWPORT_MARGIN = 8;

let nextId = 0;

@Component({
  selector: 'app-combobox',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './combobox.component.html',
  styleUrl: './combobox.component.scss',
  providers: [{provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ComboboxComponent), multi: true}]
})
export class ComboboxComponent implements OnChanges, AfterViewChecked, OnDestroy, ControlValueAccessor {

  @Input() options: ComboOption[] = [];
  @Input() value: unknown = null;
  @Output() valueChange = new EventEmitter<unknown>();
  /** Bắn SAU khi giá trị mới đã về màn cha (cả value lẫn ngModel). */
  @Output() changed = new EventEmitter<unknown>();

  @Input() placeholder: string = '';
  /** id của ô nhập, để <label for> trỏ vào. */
  @Input() inputId: string | null = null;
  @Input() ariaLabel: string = '';
  /** false: không gõ được (chỉ chọn), vẫn đủ phím mũi tên/Enter/Escape. */
  @Input() searchable: boolean = true;
  /** Hiện nút xoá; xoá thì giá trị về null. */
  @Input() clearable: boolean = false;
  @Input() invalid: boolean = false;
  @Input() disabled: boolean = false;
  /** Chữ khi lọc không ra gì. Bỏ trống thì lấy từ i18n (combobox.empty). */
  @Input() emptyText: string = '';

  @ViewChild('input') inputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('panel') panelRef?: ElementRef<HTMLElement>;

  readonly uid = `cb-${++nextId}`;
  readonly listId = `${this.uid}-list`;

  open: boolean = false;
  /** null: đang không lọc, ô nhập hiện nhãn đã chọn. */
  query: string | null = null;
  /** Vị trí trong `rows` của mục đang sáng; -1 là chưa có. */
  activeIndex: number = -1;
  rows: ComboRow[] = [];
  /** Bảng đang mở lên trên ô nhập. */
  dropUp: boolean = false;

  private needsScroll: boolean = false;
  private onChange: (value: unknown) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private readonly reposition = () => {
    if (this.open) {
      this.place();
    }
  };

  constructor(private host: ElementRef<HTMLElement>,
              private cdr: ChangeDetectorRef,
              private zone: NgZone) {
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['options']) {
      this.options = this.options ?? [];
      this.buildRows();
      if (this.activeIndex >= this.rows.length) {
        this.activeIndex = this.firstEnabled();
      }
    }
    if (changes['disabled'] && this.disabled) {
      this.close();
    }
  }

  ngAfterViewChecked(): void {
    if (!this.open) {
      return;
    }
    this.place();
    if (this.needsScroll) {
      this.needsScroll = false;
      this.scrollActiveIntoView();
    }
  }

  ngOnDestroy(): void {
    this.unlisten();
  }

  /* ---------- ControlValueAccessor ---------- */

  writeValue(value: unknown): void {
    this.value = value;
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: unknown) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    if (disabled) {
      this.close();
    }
    this.cdr.markForCheck();
  }

  /* ---------- Hiện ---------- */

  get selected(): ComboOption | undefined {
    return (this.options ?? []).find(option => option.value === this.value);
  }

  get selectedLabel(): string {
    return this.selected?.label ?? '';
  }

  /** Chữ trong ô nhập: đang gõ thì là chữ đang gõ, còn lại là nhãn đã chọn. */
  get inputText(): string {
    return this.open && this.query !== null ? this.query : this.selectedLabel;
  }

  get activeId(): string | null {
    const row = this.rows[this.activeIndex];
    return this.open && row ? this.optionId(row) : null;
  }

  optionId(row: ComboRow): string {
    return `${this.uid}-opt-${row.index}`;
  }

  isSelected(row: ComboRow): boolean {
    return row.option.value === this.value;
  }

  trackRow(_: number, row: ComboRow): number {
    return row.index;
  }

  /* ---------- Mở / đóng ---------- */

  openList(): void {
    if (this.disabled || this.open) {
      return;
    }
    this.query = null;
    this.buildRows();
    const current = this.rows.findIndex(row => this.isSelected(row) && !row.option.disabled);
    this.activeIndex = current >= 0 ? current : this.firstEnabled();
    this.open = true;
    this.needsScroll = true;
    this.listen();
  }

  /** Đóng mà không đổi giá trị; ô nhập về lại nhãn đã chọn. */
  close(): void {
    if (!this.open) {
      this.query = null;
      return;
    }
    this.open = false;
    this.query = null;
    this.activeIndex = -1;
    this.buildRows();
    this.unlisten();
    this.onTouched();
  }

  toggle(): void {
    if (this.disabled) {
      return;
    }
    if (this.open) {
      this.close();
    } else {
      this.openList();
      this.selectInputText();
    }
    this.inputRef?.nativeElement.focus();
  }

  onInputClick(): void {
    if (this.disabled) {
      return;
    }
    if (!this.searchable) {
      this.toggle();
      return;
    }
    // Ô gõ được: bấm vào chỉ mở, không đóng (để còn đặt con trỏ).
    if (!this.open) {
      this.openList();
      this.selectInputText();
    }
  }

  onInput(event: Event): void {
    if (!this.searchable) {
      return;
    }
    const text = (event.target as HTMLInputElement).value;
    if (!this.open) {
      this.openList();
    }
    this.query = text;
    this.buildRows();
    this.activeIndex = this.firstEnabled();
    this.needsScroll = true;
  }

  onBlur(): void {
    // Tab hoặc tiêu điểm đi chỗ khác: đóng, giữ nguyên giá trị.
    this.close();
    this.onTouched();
  }

  /** Bấm ra ngoài thì đóng. */
  @HostListener('document:mousedown', ['$event'])
  onDocumentMouseDown(event: MouseEvent): void {
    if (!this.open) {
      return;
    }
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    const inside = path.length
      ? path.includes(this.host.nativeElement)
      : this.host.nativeElement.contains(event.target as Node);
    if (!inside) {
      this.close();
    }
  }

  /* ---------- Bàn phím ---------- */

  onKeydown(event: KeyboardEvent): void {
    if (this.disabled) {
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!this.open) {
          // Mở ra và sáng đúng mục đang chọn; chưa đổi giá trị.
          this.openList();
        } else if (event.altKey && event.key === 'ArrowUp') {
          this.commitActive();
        } else {
          this.move(event.key === 'ArrowDown' ? 1 : -1);
        }
        return;
      case 'Home':
        if (this.open) {
          event.preventDefault();
          this.activeIndex = this.firstEnabled();
          this.needsScroll = true;
        }
        return;
      case 'End':
        if (this.open) {
          event.preventDefault();
          this.activeIndex = this.lastEnabled();
          this.needsScroll = true;
        }
        return;
      case 'Enter':
        if (this.open) {
          // Không để Enter gửi form khi đang chọn.
          event.preventDefault();
          this.commitActive();
        } else if (!this.searchable) {
          event.preventDefault();
          this.openList();
        }
        return;
      case ' ':
        if (!this.searchable) {
          event.preventDefault();
          if (this.open) {
            this.commitActive();
          } else {
            this.openList();
          }
        }
        return;
      case 'Escape':
        if (this.open) {
          // Chỉ đóng bảng này, không để hộp thoại/lịch bọc ngoài đóng theo.
          event.preventDefault();
          event.stopPropagation();
          this.close();
        }
        return;
      case 'Tab':
        this.close();
        return;
    }
  }

  /* ---------- Chọn ---------- */

  choose(row: ComboRow): void {
    if (row.option.disabled) {
      return;
    }
    this.commit(row.option.value);
    this.close();
    this.inputRef?.nativeElement.focus();
  }

  clear(event?: Event): void {
    event?.stopPropagation();
    if (this.disabled) {
      return;
    }
    this.commit(null);
    this.close();
    this.inputRef?.nativeElement.focus();
  }

  /** Giữ tiêu điểm ở ô nhập khi bấm vào bảng, để blur không đóng bảng trước khi chọn. */
  keepFocus(event: Event): void {
    event.preventDefault();
  }

  hover(index: number): void {
    if (!this.rows[index]?.option.disabled) {
      this.activeIndex = index;
    }
  }

  private commitActive(): void {
    const row = this.rows[this.activeIndex];
    if (row && !row.option.disabled) {
      this.commit(row.option.value);
    }
    this.close();
  }

  private commit(next: unknown): void {
    if (next === this.value) {
      return;
    }
    this.value = next;
    this.valueChange.emit(next);
    this.onChange(next);
    this.changed.emit(next);
  }

  private move(step: number): void {
    const count = this.rows.length;
    if (!count) {
      return;
    }
    let index = this.activeIndex;
    for (let i = 0; i < count; i++) {
      index = index < 0 ? (step > 0 ? 0 : count - 1) : index + step;
      if (index < 0 || index >= count) {
        // Không vòng: dừng ở đầu/cuối như ô chọn gốc.
        return;
      }
      if (!this.rows[index].option.disabled) {
        this.activeIndex = index;
        this.needsScroll = true;
        return;
      }
    }
  }

  private firstEnabled(): number {
    return this.rows.findIndex(row => !row.option.disabled);
  }

  private lastEnabled(): number {
    for (let i = this.rows.length - 1; i >= 0; i--) {
      if (!this.rows[i].option.disabled) {
        return i;
      }
    }
    return -1;
  }

  private buildRows(): void {
    const needle = this.query ? foldText(this.query) : '';
    const rows: ComboRow[] = [];
    let lastGroup: string | undefined;
    (this.options ?? []).forEach((option, index) => {
      if (needle && !foldText(option.label).includes(needle)) {
        return;
      }
      const group = option.group || undefined;
      const header = group && group !== lastGroup ? group : null;
      lastGroup = group;
      rows.push({option, index, header});
    });
    this.rows = rows;
  }

  private selectInputText(): void {
    const input = this.inputRef?.nativeElement;
    if (input && this.searchable) {
      setTimeout(() => input.select());
    }
  }

  /* ---------- Đặt bảng ---------- */

  /**
   * position: fixed theo khung nhìn, rồi đo lại và bù lệch: trong hộp thoại có
   * transform, fixed tính theo hộp thoại chứ không theo khung nhìn.
   */
  private place(): void {
    const input = this.inputRef?.nativeElement;
    const panel = this.panelRef?.nativeElement;
    if (!input || !panel || typeof window === 'undefined') {
      return;
    }
    const box = input.getBoundingClientRect();
    const height = Math.min(panel.scrollHeight, PANEL_MAX_HEIGHT);
    const below = window.innerHeight - box.bottom - PANEL_GAP - VIEWPORT_MARGIN;
    const above = box.top - PANEL_GAP - VIEWPORT_MARGIN;
    const up = below < height && above > below;
    this.dropUp = up;
    panel.classList.toggle('is-up', up);

    const wantTop = up ? box.top - PANEL_GAP - Math.min(height, above) : box.bottom + PANEL_GAP;
    const maxHeight = Math.max(120, Math.min(PANEL_MAX_HEIGHT, up ? above : below));
    const wantLeft = Math.max(VIEWPORT_MARGIN,
      Math.min(box.left, window.innerWidth - VIEWPORT_MARGIN - Math.max(box.width, 160)));

    panel.style.maxHeight = `${maxHeight}px`;
    panel.style.minWidth = `${box.width}px`;
    panel.style.top = `${wantTop}px`;
    panel.style.left = `${wantLeft}px`;

    const real = panel.getBoundingClientRect();
    const dx = real.left - wantLeft;
    const dy = real.top - wantTop;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      panel.style.top = `${wantTop - dy}px`;
      panel.style.left = `${wantLeft - dx}px`;
    }
  }

  private scrollActiveIntoView(): void {
    const list = this.panelRef?.nativeElement;
    const row = this.rows[this.activeIndex];
    if (!list || !row) {
      return;
    }
    const el = list.querySelector<HTMLElement>(`#${this.optionId(row)}`);
    if (!el) {
      return;
    }
    const top = el.offsetTop;
    const bottom = top + el.offsetHeight;
    if (top < list.scrollTop) {
      list.scrollTop = top;
    } else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight;
    }
  }

  private listen(): void {
    if (typeof window === 'undefined') {
      return;
    }
    this.zone.runOutsideAngular(() => {
      window.addEventListener('scroll', this.reposition, true);
      window.addEventListener('resize', this.reposition);
    });
  }

  private unlisten(): void {
    if (typeof window === 'undefined') {
      return;
    }
    window.removeEventListener('scroll', this.reposition, true);
    window.removeEventListener('resize', this.reposition);
  }
}

/**
 * Giữ nguyên mảng cũ khi danh sách mới giống hệt, để một getter dựng lại mảng
 * mỗi vòng change detection (nhãn qua translate.instant) không làm ô chọn
 * tưởng danh sách đổi. Nhãn dịch xong hay đổi ngôn ngữ thì mảng mới đi qua.
 *
 *   private sortCache = new ComboOptionCache();
 *   get sortOptions() { return this.sortCache.get(SORTS.map(...)); }
 */
export class ComboOptionCache {
  private last: ComboOption[] = [];

  get(next: ComboOption[]): ComboOption[] {
    const prev = this.last;
    const same = prev.length === next.length && next.every((option, i) =>
      option.value === prev[i].value
      && option.label === prev[i].label
      && !!option.disabled === !!prev[i].disabled
      && (option.group ?? '') === (prev[i].group ?? ''));
    if (!same) {
      this.last = next;
    }
    return this.last;
  }
}
