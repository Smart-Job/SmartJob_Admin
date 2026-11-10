// Danh sách doanh nghiệp. Mỗi hàng dẫn sang hồ sơ công ty đó.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  COMPANY_PAGE_SIZE,
  COMPANY_SORTS,
  COMPANY_TYPES,
  COMPANY_VERIFICATION_STATUSES,
  CompanySummary,
  CompanyType,
  CompanyVerificationStatus,
  Province,
  companyTone
} from '../../../Models/company';
import {isReversedRange, rangeFromIso, rangeToExclusiveIso} from '../../../Models/dateRange';
import {ResponseBackend, readPagedItems} from '../../../Models/response';
import {AddressService} from '../../../Services/addressService';
import {CompanyService} from '../../../Services/companyService';
import {DateRangeComponent} from '../../Share/date-range/date-range.component';
import {MenuComponent} from '../../Share/menu/menu.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';
import {ComboOption, ComboOptionCache, ComboboxComponent} from '../../Share/combobox/combobox.component';

@Component({
  selector: 'app-company-list',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent, DateRangeComponent, ComboboxComponent],
  templateUrl: './company-list.component.html',
  styleUrl: './company-list.component.scss'
})
export class CompanyListComponent implements OnInit {
  readonly statuses = COMPANY_VERIFICATION_STATUSES;
  readonly types = COMPANY_TYPES;
  readonly tone = companyTone;
  readonly sorts = COMPANY_SORTS;

  items: CompanySummary[] = [];
  /** Để dựng ô chọn tỉnh/thành; hỏng thì giấu ô đó, không chặn màn. */
  provinces: Province[] = [];

  keyword: string = '';
  status: CompanyVerificationStatus | '' = '';
  type: CompanyType | '' = '';
  /** null là mọi tỉnh/thành. */
  provinceCode: number | null = null;
  // Khoảng ngày tạo giữ nguyên 'yyyy-MM-dd' của ô nhập; chỉ đổi sang mốc ISO
  // (To LOẠI TRỪ) lúc gửi đi, như màn người dùng.
  createdFrom: string = '';
  createdTo: string = '';
  /** Khoá trong COMPANY_SORTS. Cách đầu tiên là mặc định của backend. */
  sortKey: string = COMPANY_SORTS[0].key;

  page: number = 0;
  size: number = COMPANY_PAGE_SIZE;
  totalPages: number = 0;
  totalItems: number = 0;

  loading: boolean = false;
  loadError: string = '';

  constructor(private http: HttpClient,
              private translate: TranslateService) {
  }

  companyService: CompanyService = new CompanyService(this.http);
  addressService: AddressService = new AddressService(this.http);

  ngOnInit(): void {
    this.loadProvinces();
    this.load();
  }

  /** Phần phụ: chỉ để có danh sách tỉnh/thành lọc theo. */
  private loadProvinces(): void {
    this.addressService.provinces().subscribe({
      next: (response: ResponseBackend) => {
        this.provinces = response.success && Array.isArray(response.data) ? response.data : [];
      },
      error: () => {
        this.provinces = [];
      }
    });
  }

  load(): void {
    // Khoảng ngược thì backend trả 400; chặn ở đây, dòng nhắc dưới ô ngày nói lý do.
    if (this.rangeReversed) {
      return;
    }
    this.loading = true;
    this.loadError = '';

    // Cách sắp xếp mặc định trùng mặc định của backend nên không gửi.
    const sort = this.sortKey !== COMPANY_SORTS[0].key
      ? this.sorts.find(option => option.key === this.sortKey)
      : undefined;

    this.companyService.search({
      keyword: this.keyword.trim(),
      verificationStatus: this.status,
      companyType: this.type,
      provinceCode: this.provinceCode,
      createdFrom: rangeFromIso(this.createdFrom),
      createdTo: rangeToExclusiveIso(this.createdTo),
      sortBy: sort?.sortBy,
      sortDirection: sort?.sortDirection,
      page: this.page,
      size: this.size
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success) {
          const paged = readPagedItems<CompanySummary>(response.data);
          this.items = paged.items;
          this.page = paged.page;
          this.totalPages = paged.totalPages;
          this.totalItems = paged.totalItems;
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
      this.loadError = this.translate.instant('co.noPermission');
    } else if (httpError?.status === 0) {
      this.loadError = this.translate.instant('common.networkError');
    } else {
      this.loadError = message || this.translate.instant('co.loadFailed');
    }
  }

  setStatus(value: CompanyVerificationStatus | ''): void {
    if (this.status === value) {
      return;
    }
    this.status = value;
    this.onSearch();
  }

  private typeCache = new ComboOptionCache();
  private provinceCache = new ComboOptionCache();
  private sortCache = new ComboOptionCache();

  get typeOptions(): ComboOption[] {
    return this.typeCache.get([
      {value: '', label: this.translate.instant('co.typeAll')},
      ...this.types.map(t => ({value: t, label: this.translate.instant('co.type.' + t)}))
    ]);
  }

  /** Mã tỉnh là số; "Tất cả" là null, đúng như [ngValue] của ô chọn cũ. */
  get provinceOptions(): ComboOption[] {
    return this.provinceCache.get([
      {value: null, label: this.translate.instant('co.provinceAll')},
      ...this.provinces.map(p => ({value: p.code, label: p.name}))
    ]);
  }

  get sortOptions(): ComboOption[] {
    return this.sortCache.get(this.sorts.map(s => ({value: s.key, label: this.translate.instant('co.sort.' + s.key)})));
  }

  setType(value: CompanyType | ''): void {
    // Loại hình có 9 giá trị, quá nhiều cho chip nên dùng ô chọn; đổi là tìm lại.
    this.type = value;
    this.onSearch();
  }

  /**
   * Ô chọn gắn [ngValue] nên thường nhận thẳng số hoặc null; vẫn ép kiểu lại
   * cho chắc, vì backend đọc `provinceCode` là Long và một chuỗi lạ sẽ thành 400.
   */
  setProvince(value: number | string | null): void {
    const code = value === null || value === '' ? null : Number(value);
    this.provinceCode = code !== null && Number.isFinite(code) ? code : null;
    this.onSearch();
  }

  setSort(key: string): void {
    if (this.sortKey === key) {
      return;
    }
    this.sortKey = key;
    this.onSearch();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  // Sắp xếp không tính là bộ lọc nên "Bỏ bộ lọc" giữ nguyên thứ tự đang chọn.
  onClearFilters(): void {
    this.keyword = '';
    this.status = '';
    this.type = '';
    this.provinceCode = null;
    this.createdFrom = '';
    this.createdTo = '';
    this.onSearch();
  }

  goPage(step: number): void {
    const next = this.page + step;
    if (next < 0 || (this.totalPages && next >= this.totalPages)) {
      return;
    }
    this.page = next;
    this.load();
  }

  get hasFilter(): boolean {
    return this.keyword.trim() !== '' || this.status !== '' || this.type !== ''
      || this.provinceCode !== null
      || this.createdFrom !== '' || this.createdTo !== '';
  }

  get rangeReversed(): boolean {
    return isReversedRange(this.createdFrom, this.createdTo);
  }

  /**
   * Tên để hiển thị. `name` có thể null khi doanh nghiệp chưa điền hồ sơ, nên
   * lùi dần sang tên giao dịch rồi email chủ tài khoản — còn hơn một dòng
   * trống không bấm vào đâu được.
   */
  title(item: CompanySummary): string {
    return item.name || item.tradeName || item.ownerEmail
      || this.translate.instant('co.noName');
  }

  /** Một dòng địa chỉ gọn từ ba mảnh backend trả rời. */
  place(item: CompanySummary): string {
    return [item.detailAddress, item.wardName, item.provinceName]
      .filter(part => !!part && part.trim() !== '')
      .join(', ');
  }
}
