// Danh sách người dùng. Mỗi hàng dẫn sang màn gán vai trò của người đó.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  AdminUser,
  USER_KINDS,
  USER_PAGE_SIZE,
  UserKind
} from '../../../Models/adminUser';
import {PagedItems, ResponseBackend} from '../../../Models/response';
import {AdminUserService} from '../../../Services/adminUserService';
import {MenuComponent} from '../../Share/menu/menu.component';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent],
  templateUrl: './user-list.component.html',
  styleUrl: './user-list.component.scss'
})
export class UserListComponent implements OnInit {
  readonly kinds = USER_KINDS;

  items: AdminUser[] = [];

  keyword: string = '';
  kind: UserKind | '' = '';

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
    this.loading = true;
    this.loadError = '';

    this.adminUserService.search({
      keyword: this.keyword.trim(),
      role: this.kind,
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

  setKind(value: UserKind | ''): void {
    if (this.kind === value) {
      return;
    }
    this.kind = value;
    this.onSearch();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  onClearFilters(): void {
    this.keyword = '';
    this.kind = '';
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
    return this.keyword.trim() !== '' || this.kind !== '';
  }
}
