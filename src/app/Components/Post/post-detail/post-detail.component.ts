// Đọc một tin rồi quyết định: /posts/:id
//
// Bốn hành động, mỗi trạng thái cho phép một bộ khác nhau (xem allowedActions
// trong Models/post.ts). Ba trong bốn đòi lý do; tất cả đều đi qua một bước
// hỏi lại vì không lấy lại được bằng một cú bấm.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  POST_PAGE_SIZE,
  PostDetail,
  PostModerationHistory,
  allowedActions,
  moderationTone
} from '../../../Models/post';
import {ResponseBackend, readPagedItems} from '../../../Models/response';
import {PostService} from '../../../Services/postService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';

type Action = 'approve' | 'reject' | 'hide' | 'restore';

@Component({
  selector: 'app-post-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, MenuComponent],
  templateUrl: './post-detail.component.html',
  styleUrl: './post-detail.component.scss'
})
export class PostDetailComponent implements OnInit {
  readonly tone = moderationTone;

  postId: number | null = null;
  post: PostDetail | null = null;

  histories: PostModerationHistory[] = [];
  historyError: string = '';

  loading: boolean = false;
  loadError: string = '';

  /** Hành động đang hỏi lại, null nghĩa là chưa chọn gì. */
  pending: Action | null = null;
  reason: string = '';
  note: string = '';
  reasonError: string = '';
  sending: boolean = false;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  postService: PostService = new PostService(this.http);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loadError = this.translate.instant('pm.notFound');
      return;
    }
    this.postId = Number(id);
    this.load();
  }

  load(): void {
    const id = this.postId;
    if (id === null) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    this.closeAsk();

    this.postService.getById(id).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success && response.data) {
          this.post = response.data as PostDetail;
          this.loadHistories();
        } else {
          this.loadError = response.message || this.translate.instant('pm.loadFailed');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.loadError = this.readError(error, 'pm.loadFailed');
      }
    });
  }

  /** Lịch sử là phần phụ: hỏng thì vẫn đọc được tin, chỉ ghi chú là thiếu. */
  private loadHistories(): void {
    const id = this.postId;
    if (id === null) {
      return;
    }
    this.historyError = '';

    this.postService.moderationHistories(id, 0, POST_PAGE_SIZE).subscribe({
      next: (response: ResponseBackend) => {
        this.histories = response.success
          ? readPagedItems<PostModerationHistory>(response.data).items
          : [];
      },
      error: () => {
        this.histories = [];
        this.historyError = this.translate.instant('pm.historyFailed');
      }
    });
  }

  private readError(error: HttpErrorResponse, fallbackKey: string): string {
    if (error.status === 403) {
      return this.translate.instant('pm.noPermission');
    }
    if (error.status === 404) {
      return this.translate.instant('pm.notFound');
    }
    if (error.status === 0) {
      return this.translate.instant('common.networkError');
    }
    return error.error?.message ?? this.translate.instant(fallbackKey);
  }

  /* ---------- Hành động ---------- */

  get actions(): Action[] {
    return this.post ? allowedActions(this.post.moderationStatus) : [];
  }

  /** Ba trong bốn hành động đòi lý do; chỉ duyệt là không. */
  get needsReason(): boolean {
    return this.pending !== null && this.pending !== 'approve';
  }

  ask(action: Action): void {
    this.pending = action;
    this.reason = '';
    this.note = '';
    this.reasonError = '';
  }

  closeAsk(): void {
    this.pending = null;
    this.reason = '';
    this.note = '';
    this.reasonError = '';
  }

  confirm(): void {
    const post = this.post;
    const action = this.pending;
    if (!post || !action || this.sending) {
      return;
    }
    if (this.needsReason && !this.reason.trim()) {
      this.reasonError = this.translate.instant('pm.reasonRequired');
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('pm.needLogin'));
      return;
    }

    const reason = this.reason.trim();
    const note = this.note.trim();

    // expectedContentRevision là bản nội dung quản trị VỪA ĐỌC trên màn này —
    // dùng contentRevision, không phải submittedRevision. Nếu doanh nghiệp sửa
    // tin trong lúc đọc thì số lệch và backend trả 409, đúng như mong muốn.
    let call;
    switch (action) {
      case 'approve':
        call = this.postService.approve(post.id, post.version, post.contentRevision, note);
        break;
      case 'reject':
        call = this.postService.reject(post.id, post.version, post.contentRevision, reason, note);
        break;
      case 'hide':
        call = this.postService.hide(post.id, post.version, reason);
        break;
      case 'restore':
        call = this.postService.restore(post.id, post.version, reason);
        break;
    }

    this.sending = true;
    call.subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.toast.error(response.message || this.translate.instant('pm.sendFailed'));
          return;
        }
        this.toast.success(this.translate.instant('pm.done.' + action));
        // Tải lại: version, trạng thái và lịch sử đều đổi sau mỗi hành động.
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        if (error.status === 409) {
          this.toast.error(this.translate.instant('pm.conflict'));
          this.load();
          return;
        }
        this.toast.error(this.readError(error, 'pm.sendFailed'));
      }
    });
  }

  /* ---------- Hiển thị ---------- */

  get place(): string {
    const loc = this.post?.location;
    if (!loc) {
      return '';
    }
    return [loc.detailAddress, loc.ward?.name, loc.province?.name]
      .filter(part => !!part && part.trim() !== '')
      .join(', ');
  }

  /** Mức lương thành một dòng đọc được, theo salaryMode backend trả. */
  get pay(): string {
    const s = this.post?.salary;
    if (!s) {
      return '';
    }
    const unit = [s.currency, s.period].filter(x => !!x).join('/');
    const money = (n: number) => n.toLocaleString('vi-VN');

    if (s.salaryMode === 'NEGOTIABLE') {
      return this.translate.instant('pm.payNegotiable');
    }
    if (s.salaryMode === 'FIXED' && s.amount !== null) {
      return [money(s.amount), unit].filter(x => !!x).join(' ');
    }
    if (s.min !== null && s.max !== null) {
      return [money(s.min) + ' – ' + money(s.max), unit].filter(x => !!x).join(' ');
    }
    if (s.min !== null) {
      return [this.translate.instant('pm.payFrom'), money(s.min), unit].filter(x => !!x).join(' ');
    }
    return '';
  }

  /** Số năm kinh nghiệm thành một dòng, chịu được chỉ có một đầu. */
  get experience(): string {
    const post = this.post;
    if (!post) {
      return '';
    }
    const {minExperience: min, maxExperience: max} = post;
    if (min === null && max === null) {
      return post.experienceLevel?.name ?? '';
    }
    if (min !== null && max !== null) {
      return this.translate.instant('pm.expRange', {min, max});
    }
    if (min !== null) {
      return this.translate.instant('pm.expFrom', {min});
    }
    return this.translate.instant('pm.expUpTo', {max});
  }

  /** Nội dung đã đổi sau lần gửi xét. */
  get movedOn(): boolean {
    const post = this.post;
    return !!post && post.submittedRevision !== null
      && post.contentRevision !== post.submittedRevision;
  }

  goQueue(): void {
    this.router.navigate(['/posts']);
  }

  openCompany(): void {
    // `company.id` trước: GET /{id} không trả `companyId` phẳng, chỉ hàng đợi
    // mới có. Đọc `companyId` ở đây là luôn undefined và nút bấm không đi đâu.
    const companyId = this.post?.company?.id ?? this.post?.companyId;
    if (companyId) {
      this.router.navigate(['/companies', companyId]);
    }
  }

  reload(): void {
    this.load();
  }
}
