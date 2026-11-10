// Danh sách người dùng. Mỗi hàng dẫn sang hồ sơ tài khoản của người đó.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DatePickerComponent} from '../../Share/date-picker/date-picker.component';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  AdminUser,
  USER_KINDS,
  USER_PAGE_SIZE,
  USER_SORTS,
  UserKind,
  accountTone
} from '../../../Models/adminUser';
import {dayEndIso, dayStartIso, isReversedRange} from '../../../Models/dateRange';
import {PagedItems, ResponseBackend} from '../../../Models/response';
import {AdminUserService} from '../../../Services/adminUserService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';
import {ComboOption, ComboOptionCache, ComboboxComponent} from '../../Share/combobox/combobox.component';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, RouterLink, TranslateModule, MenuComponent, DatePickerComponent, ComboboxComponent],
  templateUrl: './user-list.component.html',
  styleUrl: './user-list.component.scss'
})
export class UserListComponent implements OnInit {
  readonly kinds = USER_KINDS;
  readonly tone = accountTone;
  readonly sorts = USER_SORTS;

  items: AdminUser[] = [];

  keyword: string = '';
  kind: UserKind | '' = '';
  // null là "không lọc". `false` là giá trị lọc thật nên không dùng được falsy
  // làm dấu hiệu bỏ qua.
  active: boolean | null = null;
  emailVerified: boolean | null = null;

  // Bốn ô ngày giữ nguyên 'yyyy-MM-dd' của ô nhập; chỉ đổi sang mốc ISO lúc
  // gửi đi (Models/dateRange.ts), để ô hiện đúng ngày người dùng đã chọn.
  createdFrom: string = '';
  createdTo: string = '';
  lastLoginFrom: string = '';
  lastLoginTo: string = '';

  /** Khoá trong USER_SORTS. Cách đầu tiên là mặc định của backend. */
  sortKey: string = USER_SORTS[0].key;

  page: number = 0;
  size: number = USER_PAGE_SIZE;
  totalPages: number = 0;
  totalItems: number = 0;

  loading: boolean = false;
  loadError: string = '';

  constructor(private http: HttpClient,
              private translate: TranslateService) {
  }

  adminUserService: AdminUserService = new AdminUserService(this.http);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    // Khoảng ngược thì backend trả 400; chặn ở đây và để dòng nhắc dưới ô ngày
    // nói lý do, thay vì xoá danh sách bằng một lỗi chung chung.
    if (this.rangeReversed) {
      return;
    }
    this.loading = true;
    this.loadError = '';

    // Cách sắp xếp mặc định trùng mặc định của backend nên không gửi.
    const sort = this.sortKey !== USER_SORTS[0].key
      ? this.sorts.find(option => option.key === this.sortKey)
      : undefined;

    this.adminUserService.search({
      keyword: this.keyword.trim(),
      role: this.kind,
      active: this.active,
      emailVerified: this.emailVerified,
      createdFrom: dayStartIso(this.createdFrom),
      createdTo: dayEndIso(this.createdTo),
      lastLoginFrom: dayStartIso(this.lastLoginFrom),
      lastLoginTo: dayEndIso(this.lastLoginTo),
      sortBy: sort?.sortBy,
      sortDirection: sort?.sortDirection,
      page: this.page,
      size: this.size
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success) {
          const paged = (response.data ?? {}) as Partial<PagedItems<AdminUser>>;
          this.items = Array.isArray(paged.items) ? paged.items : [];
          this.totalPages = paged.totalPages ?? 0;
          this.totalItems = paged.totalItems ?? 0;
          this.page = paged.page ?? 0;
        } else {
          this.fail(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.fail(error.error?.message, error);
      }
    });
  }

  private fail(message?: string, httpError?: HttpErrorResponse): void {
    this.items = [];
    this.totalPages = 0;
    this.totalItems = 0;

    if (httpError?.status === 403) {
      this.loadError = this.translate.instant('usr.noPermission');
    } else if (httpError?.status === 0) {
      this.loadError = this.translate.instant('common.networkError');
    } else {
      this.loadError = message || this.translate.instant('usr.loadFailed');
    }
  }

  /* ---------- Bộ lọc ---------- */

  setKind(value: UserKind | ''): void {
    if (this.kind === value) {
      return;
    }
    this.kind = value;
    this.onSearch();
  }

  setActive(value: boolean | null): void {
    if (this.active === value) {
      return;
    }
    this.active = value;
    this.onSearch();
  }

  setEmailVerified(value: boolean | null): void {
    if (this.emailVerified === value) {
      return;
    }
    this.emailVerified = value;
    this.onSearch();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  /** Đổi cách sắp xếp: thứ tự đổi thì trang đang đứng không còn nghĩa, về trang đầu. */
  private sortCache = new ComboOptionCache();

  get sortOptions(): ComboOption[] {
    return this.sortCache.get(this.sorts.map(s => ({value: s.key, label: this.translate.instant('usr.sort.' + s.key)})));
  }

  setSort(key: string): void {
    if (this.sortKey === key) {
      return;
    }
    this.sortKey = key;
    this.onSearch();
  }

  // Sắp xếp KHÔNG tính là bộ lọc: nó không làm danh sách rỗng đi, và "Bỏ bộ
  // lọc" mà đảo luôn thứ tự người ta vừa chọn thì là làm quá tay.
  onClearFilters(): void {
    this.keyword = '';
    this.kind = '';
    this.active = null;
    this.emailVerified = null;
    this.createdFrom = '';
    this.createdTo = '';
    this.lastLoginFrom = '';
    this.lastLoginTo = '';
    this.onSearch();
  }

  get hasFilter(): boolean {
    return this.keyword.trim() !== ''
      || this.kind !== ''
      || this.active !== null
      || this.emailVerified !== null
      || this.createdFrom !== '' || this.createdTo !== ''
      || this.lastLoginFrom !== '' || this.lastLoginTo !== '';
  }

  get rangeReversed(): boolean {
    return isReversedRange(this.createdFrom, this.createdTo)
      || isReversedRange(this.lastLoginFrom, this.lastLoginTo);
  }

  /* ---------- Hiển thị ---------- */

  goPage(step: number): void {
    const next = this.page + step;
    if (next < 0 || (this.totalPages && next >= this.totalPages)) {
      return;
    }
    this.page = next;
    this.load();
  }

  /** Tên để đọc. fullName có thể rỗng nên lùi về email. */
  title(item: AdminUser): string {
    return item.fullName?.trim() || item.email;
  }
}
