// Hàng đợi kiểm duyệt tin. Lọc theo trạng thái kiểm duyệt; mỗi hàng dẫn sang
// màn đọc tin và quyết định.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  MODERATION_STATUSES,
  ModerationStatus,
  POST_PAGE_SIZE,
  PostModerationItem,
  moderationTone
} from '../../../Models/post';
import {ResponseBackend, readPagedItems} from '../../../Models/response';
import {PostService} from '../../../Services/postService';
import {MenuComponent} from '../../Share/menu/menu.component';

@Component({
  selector: 'app-post-queue',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent],
  templateUrl: './post-queue.component.html',
  styleUrl: './post-queue.component.scss'
})
export class PostQueueComponent implements OnInit {
  readonly statuses = MODERATION_STATUSES;
  readonly tone = moderationTone;

  items: PostModerationItem[] = [];

  // Backend mặc định PENDING, và đó cũng là việc cần làm nên để nguyên.
  status: ModerationStatus = 'PENDING';
  keyword: string = '';

  page: number = 0;
  size: number = POST_PAGE_SIZE;
  totalPages: number = 0;
  totalItems: number = 0;

  loading: boolean = false;
  loadError: string = '';

  constructor(private http: HttpClient,
              private translate: TranslateService) {
  }

  postService: PostService = new PostService(this.http);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.loadError = '';

    this.postService.moderationQueue({
      status: this.status,
      keyword: this.keyword.trim(),
      page: this.page,
      size: this.size
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success) {
          // Hàng đợi dùng vỏ PagedItems; chỉ POST /posts/search mới dùng vỏ Spring.
          const paged = readPagedItems<PostModerationItem>(response.data);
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
      this.loadError = this.translate.instant('pm.noPermission');
    } else if (httpError?.status === 0) {
      this.loadError = this.translate.instant('common.networkError');
    } else {
      this.loadError = message || this.translate.instant('pm.loadFailed');
    }
  }

  setStatus(value: ModerationStatus): void {
    if (this.status === value) {
      return;
    }
    this.status = value;
    this.page = 0;
    this.load();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  goPage(step: number): void {
    const next = this.page + step;
    if (next < 0 || (this.totalPages && next >= this.totalPages)) {
      return;
    }
    this.page = next;
    this.load();
  }

  get hasKeyword(): boolean {
    return this.keyword.trim() !== '';
  }

  /**
   * Nội dung tin đã đổi sau lần gửi xét — tức bản đang chờ không còn là bản
   * doanh nghiệp gửi. Đáng nêu ra vì quyết định sẽ áp lên bản hiện tại.
   */
  movedOn(item: PostModerationItem): boolean {
    return item.submittedRevision !== null && item.contentRevision !== item.submittedRevision;
  }
}
