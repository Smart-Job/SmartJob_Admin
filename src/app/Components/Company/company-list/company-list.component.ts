// Danh sách doanh nghiệp. Mỗi hàng dẫn sang hồ sơ công ty đó.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  COMPANY_PAGE_SIZE,
  COMPANY_TYPES,
  COMPANY_VERIFICATION_STATUSES,
  CompanySummary,
  CompanyType,
  CompanyVerificationStatus,
  companyTone
} from '../../../Models/company';
import {ResponseBackend, readPagedItems} from '../../../Models/response';
import {CompanyService} from '../../../Services/companyService';
import {MenuComponent} from '../../Share/menu/menu.component';

@Component({
  selector: 'app-company-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent],
  templateUrl: './company-list.component.html',
  styleUrl: './company-list.component.scss'
})
export class CompanyListComponent implements OnInit {
  readonly statuses = COMPANY_VERIFICATION_STATUSES;
  readonly types = COMPANY_TYPES;
  readonly tone = companyTone;

  items: CompanySummary[] = [];

  keyword: string = '';
  status: CompanyVerificationStatus | '' = '';
  type: CompanyType | '' = '';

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

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.loadError = '';

    this.companyService.search({
      keyword: this.keyword.trim(),
      verificationStatus: this.status,
      companyType: this.type,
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

  setType(value: CompanyType | ''): void {
    // Loại hình có 9 giá trị, quá nhiều cho chip nên dùng ô chọn; đổi là tìm lại.
    this.type = value;
    this.onSearch();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  onClearFilters(): void {
    this.keyword = '';
    this.status = '';
    this.type = '';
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
    return this.keyword.trim() !== '' || this.status !== '' || this.type !== '';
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
