// Đọc một tin rồi quyết định: /posts/:id
//
// Hai hành động — ẩn và gỡ ẩn — và mỗi trạng thái chỉ mở đúng một trong hai
// (xem allowedActions trong Models/post.ts). Cả hai đòi lý do, và cả hai đi
// qua một bước hỏi lại vì không lấy lại được bằng một cú bấm.
//
// Duyệt và từ chối nội dung đã bỏ khỏi phạm vi cổng này, nên tin ĐANG CHỜ ở đây
// chỉ đọc được chứ không quyết được.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnDestroy, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  POST_PAGE_SIZE,
  PostDetail,
  PostModerationHistory,
  RISK_POLL_LIMIT,
  RISK_POLL_MS,
  allowedActions,
  moderationTone
} from '../../../Models/post';
import {AuthImageDirective} from '../../../Directives/authImage.directive';
import {ResponseBackend, readPagedItems} from '../../../Models/response';
import {PostService} from '../../../Services/postService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {PostRiskComponent} from '../post-risk/post-risk.component';
import {TextSegment, plainText, segmentText} from '../post-risk/risk-highlight';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

type Action = 'hide' | 'restore';

/** Làm nổi chỗ trích dẫn trong bao lâu sau khi bấm dấu hiệu: đủ để mắt bắt kịp rồi tắt. */
export const EVIDENCE_FLASH_MS = 2000;

@Component({
  selector: 'app-post-detail',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, TranslateModule, MenuComponent, AuthImageDirective, PostRiskComponent],  templateUrl: './post-detail.component.html',
  styleUrl: './post-detail.component.scss'
})
export class PostDetailComponent implements OnInit, OnDestroy {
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
  reasonError: string = '';
  sending: boolean = false;

  tokenService: TokenService = new TokenService();

  /**
   * Các trường nội dung đã cắt thành đoạn theo trích dẫn của AI. Tính một lần
   * mỗi khi tin hay kết quả AI đổi, không tính lại trong mỗi vòng change detection.
   */
  highlights: Record<string, TextSegment[]> = {};
  /** Theo chỉ số dấu hiệu: id của chỗ tô đầu tiên, null khi không thấy trong tin. */
  evidenceAnchors: (string | null)[] = [];
  /** Dấu hiệu vừa bấm, đang được làm nổi trong nội dung tin. */
  focusedFinding: number | null = null;
  private flashTimer: ReturnType<typeof setTimeout> | null = null;

  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollsLeft: number = RISK_POLL_LIMIT;
  /** Tải lại tin thì kết quả hỏi lại đang bay của lần trước không còn đúng. */
  private riskToken: number = 0;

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

  ngOnDestroy(): void {
    this.riskToken += 1;
    this.stopPoll();
    this.clearFlash();
  }

  load(): void {
    const id = this.postId;
    if (id === null) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    this.closeAsk();
    this.stopPoll();
    this.riskToken += 1;
    this.pollsLeft = RISK_POLL_LIMIT;

    this.postService.getById(id).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success && response.data) {
          this.post = response.data as PostDetail;
          this.buildHighlights();
          this.loadHistories();
          this.schedulePoll();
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

  /* ---------- Chờ AI rà soát xong ---------- */

  /** Đã hỏi đủ số lần mà AI vẫn chưa xong: để người dùng tự bấm tải lại. */
  get riskStalled(): boolean {
    return this.pollsLeft <= 0;
  }

  /** Bấm "Tải lại" trên khối AI: chỉ hỏi lại đánh giá, không dựng lại cả màn. */
  refreshRisk(): void {
    this.stopPoll();
    this.pollsLeft = RISK_POLL_LIMIT;
    this.fetchRisk();
  }

  private schedulePoll(): void {
    this.stopPoll();
    if (this.pollsLeft > 0 && this.post?.riskAssessment?.status === 'PENDING') {
      this.pollTimer = setTimeout(() => this.poll(), RISK_POLL_MS);
    }
  }

  private stopPoll(): void {
    if (this.pollTimer !== null) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private poll(): void {
    this.pollTimer = null;
    // Tab đang ẩn thì đừng tốn request, cũng đừng tính vào số lần hỏi.
    if (document.hidden) {
      this.schedulePoll();
      return;
    }
    this.pollsLeft -= 1;
    this.fetchRisk();
  }

  /**
   * Chỉ lấy khối đánh giá. Thay cả tin thì `version` đổi theo mà ô lý do đang mở
   * vẫn gửi số cũ, và nội dung đổi ngay trước mắt người đang đọc để quyết định.
   */
  private fetchRisk(): void {
    const id = this.postId;
    if (id === null) {
      return;
    }
    const token = this.riskToken;

    this.postService.getById(id).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.riskToken) {
          return;
        }
        if (response.success && response.data && this.post) {
          this.post.riskAssessment = (response.data as PostDetail).riskAssessment;
          this.buildHighlights();
        }
        this.schedulePoll();
      },
      error: () => {
        if (token === this.riskToken) {
          this.schedulePoll();
        }
      }
    });
  }

  /* ---------- Tô trích dẫn của AI trong nội dung tin ---------- */

  /** Mô tả ở dạng chữ trơn — đúng thứ backend gửi AI đọc, nên trích dẫn mới khớp. */
  get descriptionText(): string {
    return plainText(this.post?.description);
  }

  /**
   * Cắt từng trường đang hiển thị theo trích dẫn, rồi ghi chỗ tô ĐẦU TIÊN của
   * mỗi dấu hiệu theo đúng thứ tự trường trên màn — bấm dấu hiệu là tới chỗ mắt
   * gặp nó trước nhất.
   */
  private buildHighlights(): void {
    const post = this.post;
    const assessment = post?.riskAssessment;
    const findings = assessment?.status === 'COMPLETED' ? assessment.result?.findings ?? [] : [];
    const quotes = findings.map(finding => finding.evidence);

    const fields: [string, string | null | undefined][] = post ? [
      ['title', post.title],
      ['jobPosition', post.jobPosition?.name],
      ['workType', post.workType],
      ['jobType', post.jobType],
      ['place', this.place],
      ['description', this.descriptionText],
      ...(post.skills ?? []).map((s, i): [string, string] => ['skill' + i, s.name]),
      ...(post.benefits ?? []).map((b, i): [string, string] => ['benefit' + i, b.name])
    ] : [];

    const highlights: Record<string, TextSegment[]> = {};
    const anchors: (string | null)[] = quotes.map(() => null);
    for (const [key, text] of fields) {
      const segments = segmentText(text, quotes);
      highlights[key] = segments;
      segments.forEach((segment, k) => {
        for (const id of segment.starts) {
          anchors[id] = anchors[id] ?? this.markId(key, k);
        }
      });
    }
    this.highlights = highlights;
    this.evidenceAnchors = anchors;
    // Kết quả AI đổi thì chỉ số dấu hiệu cũ không còn chỉ đúng chỗ nào nữa.
    this.clearFlash();
  }

  markId(key: string, index: number): string {
    return 'ev-' + key + '-' + index;
  }

  /** Đoạn này có thuộc dấu hiệu vừa bấm không. */
  isFocused(segment: TextSegment): boolean {
    return this.focusedFinding !== null && segment.ids.includes(this.focusedFinding);
  }

  /** Bấm "Xem trong tin": cuộn tới chỗ tô, làm nổi trong chốc lát, và dời focus tới đó. */
  locateFinding(index: number): void {
    const id = this.evidenceAnchors[index];
    const element = id ? document.getElementById(id) : null;
    if (!element) {
      return;
    }
    // Người xin giảm chuyển động thì nhảy thẳng tới, không trượt.
    const reduce = typeof matchMedia === 'function'
      && matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'center'});
    // Dời focus để người dùng bàn phím và trình đọc màn hình cũng tới đúng chỗ.
    element.focus({preventScroll: true});

    this.clearFlash();
    this.focusedFinding = index;
    this.flashTimer = setTimeout(() => {
      this.flashTimer = null;
      this.focusedFinding = null;
    }, EVIDENCE_FLASH_MS);
  }

  private clearFlash(): void {
    if (this.flashTimer !== null) {
      clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
    this.focusedFinding = null;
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
    return this.post ? allowedActions(this.post) : [];
  }

  ask(action: Action): void {
    this.pending = action;
    this.reason = '';
    this.reasonError = '';
  }

  closeAsk(): void {
    this.pending = null;
    this.reason = '';
    this.reasonError = '';
  }

  confirm(): void {
    const post = this.post;
    const action = this.pending;
    if (!post || !action || this.sending) {
      return;
    }
    // Cả hai hành động còn lại đều đòi lý do, không còn trường hợp miễn.
    if (!this.reason.trim()) {
      this.reasonError = this.translate.instant('pm.reasonRequired');
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('pm.needLogin'));
      return;
    }

    const reason = this.reason.trim();

    // Chỉ `version` đi theo, không có revision: hide và restore không nhận
    // `expectedContentRevision` — chỉ approve và reject nhận, và hai cái đó
    // đã bỏ khỏi phạm vi.
    const call = action === 'hide'
      ? this.postService.hide(post.id, post.version, reason)
      : this.postService.restore(post.id, post.version, reason);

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
