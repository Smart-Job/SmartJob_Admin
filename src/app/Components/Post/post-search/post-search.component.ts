// Tin tuyển dụng: /posts
//
// Màn danh sách DUY NHẤT của khu tin, dựng trên `POST /admin/posts/search`.
// Màn hàng đợi kiểm duyệt cũ đã bỏ: nó chỉ lọc được theo trạng thái kiểm
// duyệt, mà endpoint ở đây làm được đúng việc đó và còn lọc thêm theo vòng đời
// tin, theo doanh nghiệp, theo tài khoản người đăng; mỗi dòng cũng mang đủ nội
// dung nên hiện được tên công ty với nơi làm việc (hàng đợi chỉ trả
// `companyId` trơ).
//
// Việc ẩn và gỡ ẩn tin làm NGAY TRONG HÀNG, qua một bước hỏi lại chen vào dưới
// hàng đó. Đọc kỹ rồi mới quyết thì mở màn chi tiết — ở đó cũng có hai việc này.
//
// `?companyId=` và `?employerId=` trên địa chỉ là đường vào từ hồ sơ doanh
// nghiệp và hồ sơ tài khoản: bấm con số là tới đúng danh sách tin của họ.
// `?visibleHighRiskOnly=true` là đường vào từ ô "tin rủi ro cao đang công khai"
// của trang tổng quan; nút bật/tắt bộ lọc đó ghi lại chính tham số này.

import {CommonModule} from '@angular/common';
import {Subscription} from 'rxjs';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnDestroy, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  MODERATION_STATUSES,
  ModerationStatus,
  POST_PAGE_SIZE,
  POST_STATUSES,
  PostDetail,
  RISK_POLL_LIMIT,
  RISK_POLL_MS,
  PostStatus,
  allowedActions,
  moderationTone
} from '../../../Models/post';
import {isReversedRange, rangeFromIso, rangeToExclusiveIso} from '../../../Models/dateRange';
import {ResponseBackend, readSpringPage} from '../../../Models/response';
import {PostService} from '../../../Services/postService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {DateRangeComponent} from '../../Share/date-range/date-range.component';
import {MenuComponent} from '../../Share/menu/menu.component';
import {PostRiskComponent} from '../post-risk/post-risk.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';
import {nextPage} from '../../../Services/listPaging';

@Component({
  selector: 'app-post-search',
  standalone: true,
  imports: [DisplayDatePipe, CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent, PostRiskComponent,
    DateRangeComponent],
  templateUrl: './post-search.component.html',
  styleUrl: './post-search.component.scss'
})
export class PostSearchComponent implements OnInit, OnDestroy {
  readonly postStatuses = POST_STATUSES;
  readonly moderationStatuses = MODERATION_STATUSES;
  readonly tone = moderationTone;

  items: PostDetail[] = [];

  keyword: string = '';
  status: PostStatus | '' = '';
  moderationStatus: ModerationStatus | '' = '';
  // null là "không lọc"; `false` là giá trị lọc thật nên không dùng được falsy.
  publicationHeld: boolean | null = null;
  // Khoảng ngày TẠO tin, giữ 'yyyy-MM-dd' của ô nhập; đổi sang mốc ISO (To LOẠI
  // TRỪ) lúc gửi. Backend lọc trước phân trang nên totalElements vẫn đúng.
  createdFrom: string = '';
  createdTo: string = '';

  /** Phạm vi lấy từ địa chỉ, không đổi được tại chỗ — chỉ bỏ ra được. */
  companyId: number | null = null;
  employerId: number | null = null;
  /**
   * Lọc ở SERVER: chỉ tin đang công khai mà AI chấm HIGH, trên toàn hệ thống.
   * Sống trên địa chỉ (không chỉ trong biến) để link từ trang tổng quan mở
   * đúng danh sách và địa chỉ đang xem còn chia sẻ được.
   */
  visibleHighRiskOnly: boolean = false;

  page: number = 0;
  size: number = POST_PAGE_SIZE;
  totalPages: number = 0;
  totalItems: number = 0;

  loading: boolean = false;
  loadError: string = '';

  /** Số hàng giả khi đang tải: gần bằng một màn, đủ để trang không nhảy khi dữ liệu về. */
  readonly skeletonRows = [0, 1, 2, 3, 4, 5];

  /**
   * Chỉ hiện tin AI chấm cao/trung bình — lọc NGAY TRÊN TRANG ĐANG XEM, không
   * gửi lên server: `POST admin/posts/search` không có bộ lọc hay sắp xếp theo
   * mức rủi ro. Nhãn trên màn phải nói rõ điều đó, không thì Admin tưởng đã
   * thấy hết tin rủi ro của cả hệ thống.
   */
  riskOnly: boolean = false;

  /** Tin đang hỏi lại, cùng việc sắp làm với nó. */
  pendingId: number | null = null;
  pendingAction: 'hide' | 'restore' | null = null;
  reason: string = '';
  reasonError: string = '';
  sending: boolean = false;

  tokenService: TokenService = new TokenService();

  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollsLeft: number = RISK_POLL_LIMIT;
  /** Đổi bộ lọc hay đổi trang thì kết quả đang bay của lần trước không còn đúng. */
  private loadToken: number = 0;

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  postService: PostService = new PostService(this.http);

  private querySub: Subscription | null = null;

  ngOnInit(): void {
    // Theo dõi chứ không đọc ảnh chụp một lần: điều hướng chỉ đổi tham số trên
    // cùng đường dẫn thì Angular DÙNG LẠI component, nên ảnh chụp sẽ cũ — bấm
    // "bỏ phạm vi" hay tắt bộ lọc rủi ro (cả hai đều đổi địa chỉ) sẽ không có
    // tác dụng. Lần phát đầu chạy ngay, thay cho lần tải đầu.
    this.querySub = this.route.queryParamMap.subscribe(query => {
      this.companyId = this.readId(query.get('companyId'));
      this.employerId = this.readId(query.get('employerId'));
      this.visibleHighRiskOnly = query.get('visibleHighRiskOnly') === 'true';
      // Đổi phạm vi là một danh sách khác: về trang đầu.
      this.page = 0;
      this.load();
    });
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
    this.loadToken += 1;
    this.stopPoll();
  }

  /** Tham số trên địa chỉ do người dùng sửa được, nên số rác phải bỏ qua. */
  private readId(raw: string | null): number | null {
    const value = Number(raw);
    return raw !== null && Number.isInteger(value) && value > 0 ? value : null;
  }

  load(): void {
    // Khoảng ngược thì backend trả 400; chặn ở đây, dòng nhắc dưới ô ngày nói lý do.
    if (this.rangeReversed) {
      return;
    }
    this.loading = true;
    this.loadError = '';
    this.closeAsk();
    this.stopPoll();
    this.pollsLeft = RISK_POLL_LIMIT;
    const token = ++this.loadToken;

    this.postService.search(this.currentFilter()).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.loadToken) {
          return;
        }
        this.loading = false;
        if (response.success) {
          // Vỏ Spring Page (content/totalElements/number) — CHỈ endpoint này
          // dùng vỏ đó, mọi API admin khác dùng PagedItems.
          const paged = readSpringPage<PostDetail>(response.data);
          this.items = paged.items;
          this.page = paged.page;
          this.totalPages = paged.totalPages;
          this.totalItems = paged.totalItems;
          this.schedulePoll();
        } else {
          this.fail(response.message);
        }
      },
      error: (error: HttpErrorResponse) => {
        if (token !== this.loadToken) {
          return;
        }
        this.loading = false;
        this.fail(error.error?.message, error);
      }
    });
  }

  private currentFilter() {
    return {
      page: this.page,
      size: this.size,
      keyword: this.keyword.trim() || undefined,
      status: this.status || undefined,
      moderationStatus: this.moderationStatus || undefined,
      companyId: this.companyId ?? undefined,
      employerId: this.employerId ?? undefined,
      publicationHeld: this.publicationHeld ?? undefined,
      createdFrom: rangeFromIso(this.createdFrom),
      createdTo: rangeToExclusiveIso(this.createdTo),
      // Chỉ gửi khi bật: `false` không có nghĩa "tin an toàn", nên đừng gửi nó.
      visibleHighRiskOnly: this.visibleHighRiskOnly || undefined
    };
  }

  /* ---------- Chờ AI rà soát xong ---------- */

  private schedulePoll(): void {
    this.stopPoll();
    if (this.pollsLeft > 0 && this.items.some(item => item.riskAssessment?.status === 'PENDING')) {
      this.pollTimer = setTimeout(() => this.poll(), RISK_POLL_MS);
    }
  }

  private stopPoll(): void {
    if (this.pollTimer !== null) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  /**
   * Hỏi lại đúng API danh sách, nhưng chỉ lấy khối đánh giá. Thay cả hàng thì
   * `version` đổi theo mà ô lý do đang mở vẫn gửi số cũ, và hàng có thể biến mất
   * ngay trước mắt người đang đọc.
   */
  private poll(): void {
    this.pollTimer = null;
    // Tab đang ẩn thì đừng tốn request, cũng đừng tính vào số lần hỏi.
    if (document.hidden) {
      this.schedulePoll();
      return;
    }
    this.pollsLeft -= 1;
    const token = this.loadToken;

    this.postService.search(this.currentFilter()).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.loadToken) {
          return;
        }
        if (response.success) {
          const rows = readSpringPage<PostDetail>(response.data).items;
          for (const item of this.items) {
            const fresh = rows.find(row => row.id === item.id);
            if (fresh) {
              item.riskAssessment = fresh.riskAssessment;
            }
          }
        }
        this.schedulePoll();
      },
      error: () => {
        if (token === this.loadToken) {
          this.schedulePoll();
        }
      }
    });
  }

  private fail(message?: string, httpError?: HttpErrorResponse): void {
    this.items = [];
    this.totalPages = 0;
    this.totalItems = 0;
    this.loadError = this.readError(httpError, message, 'pm.loadFailed');
  }

  private readError(httpError: HttpErrorResponse | undefined, message: string | undefined,
                    fallbackKey: string): string {
    if (httpError?.status === 403) {
      // Thông điệp 403 của cổng này nói rõ nguyên nhân nên giữ nguyên lời
      // backend thì hữu ích hơn câu chung.
      return httpError.error?.message || this.translate.instant('pm.noPermission');
    }
    if (httpError?.status === 0) {
      return this.translate.instant('common.networkError');
    }
    return message || httpError?.error?.message || this.translate.instant(fallbackKey);
  }

  /* ---------- Ẩn và gỡ ẩn, làm ngay trong hàng ---------- */

  /** Việc làm được với một tin, theo trạng thái kiểm duyệt của nó. */
  actionsOf(post: PostDetail): ('hide' | 'restore')[] {
    return allowedActions(post);
  }

  ask(post: PostDetail, action: 'hide' | 'restore'): void {
    this.pendingId = post.id;
    this.pendingAction = action;
    this.reason = '';
    this.reasonError = '';
  }

  closeAsk(): void {
    this.pendingId = null;
    this.pendingAction = null;
    this.reason = '';
    this.reasonError = '';
  }

  confirm(post: PostDetail): void {
    const action = this.pendingAction;
    if (this.pendingId !== post.id || !action || this.sending) {
      return;
    }
    // Cả hai việc đều đòi lý do, và doanh nghiệp đọc được lý do đó.
    if (!this.reason.trim()) {
      this.reasonError = this.translate.instant('pm.reasonRequired');
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('pm.needLogin'));
      return;
    }

    this.sending = true;
    const reason = this.reason.trim();

    const call = action === 'hide'
      ? this.postService.hide(post.id, post.version, reason)
      : this.postService.restore(post.id, post.version, reason);

    call.subscribe({
      next: (response: ResponseBackend) => {
        this.sending = false;
        if (!response.success) {
          this.toast.error(response.message || this.translate.instant('pm.sendFailed'));
          return;
        }
        this.toast.success(this.translate.instant('pm.done.' + action));
        // Tải lại cả trang thay vì sửa một hàng: `version` và trạng thái của
        // tin đó đều đổi, mà bộ lọc đang bật có thể khiến nó rời khỏi danh sách.
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.sending = false;
        if (error.status === 409) {
          this.toast.error(this.translate.instant('pm.conflict'));
          this.load();
          return;
        }
        this.toast.error(this.readError(error, undefined, 'pm.sendFailed'));
      }
    });
  }

  /* ---------- Bộ lọc ---------- */

  setStatus(value: PostStatus | ''): void {
    if (this.status === value) {
      return;
    }
    this.status = value;
    this.onSearch();
  }

  setModerationStatus(value: ModerationStatus | ''): void {
    if (this.moderationStatus === value) {
      return;
    }
    this.moderationStatus = value;
    this.onSearch();
  }

  setHeld(value: boolean | null): void {
    if (this.publicationHeld === value) {
      return;
    }
    this.publicationHeld = value;
    this.onSearch();
  }

  onSearch(): void {
    this.page = 0;
    this.load();
  }

  onClearFilters(): void {
    this.keyword = '';
    this.status = '';
    this.moderationStatus = '';
    this.publicationHeld = null;
    this.createdFrom = '';
    this.createdTo = '';
    if (this.visibleHighRiskOnly) {
      // Bộ lọc này sống trên địa chỉ: đổi địa chỉ là đủ, lượt phát của
      // queryParamMap sẽ tải lại — gọi thêm onSearch() là tải hai lần.
      this.setQuery({visibleHighRiskOnly: null});
      return;
    }
    this.onSearch();
  }

  /** Bật/tắt bộ lọc tin rủi ro cao đang công khai, qua địa chỉ. */
  toggleHighRisk(): void {
    this.setQuery({visibleHighRiskOnly: this.visibleHighRiskOnly ? null : 'true'});
  }

  /**
   * Bỏ phạm vi doanh nghiệp / tài khoản: đổi địa chỉ để địa chỉ còn chia sẻ
   * được. Chỉ gỡ hai tham số đó, giữ nguyên bộ lọc rủi ro nếu đang bật.
   */
  clearScope(): void {
    this.setQuery({companyId: null, employerId: null});
  }

  /** Gộp vào tham số hiện có; `replaceUrl` để nút Back không phải lùi qua từng lần bật tắt. */
  private setQuery(params: Record<string, string | null>): void {
    this.router.navigate([], {
      relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: true
    });
  }

  get hasFilter(): boolean {
    return this.keyword.trim() !== ''
      || this.status !== ''
      || this.moderationStatus !== ''
      || this.publicationHeld !== null
      || this.visibleHighRiskOnly
      || this.createdFrom !== '' || this.createdTo !== '';
  }

  get hasScope(): boolean {
    return this.companyId !== null || this.employerId !== null;
  }

  get rangeReversed(): boolean {
    return isReversedRange(this.createdFrom, this.createdTo);
  }

  /* ---------- Rủi ro trên trang đang xem ---------- */

  /** Mức rủi ro chỉ có nghĩa khi AI đã phân tích xong. */
  riskLevelOf(post: PostDetail): string | null {
    const assessment = post.riskAssessment;
    return assessment?.status === 'COMPLETED' ? assessment.result?.riskLevel ?? null : null;
  }

  isRisky(post: PostDetail): boolean {
    const level = this.riskLevelOf(post);
    return level === 'HIGH' || level === 'MEDIUM';
  }

  /** Đếm trên đúng những dòng đang tải về, không phải trên toàn bộ kết quả. */
  get pageRisk(): {high: number; medium: number; pending: number} {
    let high = 0;
    let medium = 0;
    let pending = 0;
    for (const item of this.items) {
      const level = this.riskLevelOf(item);
      if (level === 'HIGH') {
        high += 1;
      } else if (level === 'MEDIUM') {
        medium += 1;
      } else if (item.riskAssessment?.status === 'PENDING') {
        pending += 1;
      }
    }
    return {high, medium, pending};
  }

  get visibleItems(): PostDetail[] {
    return this.riskOnly ? this.items.filter(item => this.isRisky(item)) : this.items;
  }

  toggleRiskOnly(): void {
    this.riskOnly = !this.riskOnly;
    // Tin đang hỏi lại có thể vừa bị ẩn khỏi danh sách; để khung hỏi treo lơ lửng
    // là gửi lý do cho một tin không còn nhìn thấy.
    if (this.riskOnly && this.pendingId !== null
      && !this.visibleItems.some(item => item.id === this.pendingId)) {
      this.closeAsk();
    }
  }

  trackById(_: number, post: PostDetail): number {
    return post.id;
  }

  /* ---------- Hiển thị ---------- */

  goPage(step: number): void {
    const next = nextPage(this.page, step, this.totalPages);
    if (next === null) {
      return;
    }
    this.page = next;
    this.load();
  }

  /**
   * Tên doanh nghiệp. `company.name` NULL ở 24/28 dòng thật, nên lùi dần sang
   * tên giao dịch rồi số hiệu thay vì để ô trống.
   */
  companyOf(post: PostDetail): string {
    const company = post.company;
    if (!company) {
      return '';
    }
    return company.name || company.tradeName
      || this.translate.instant('pm.companyNo', {id: company.id});
  }

  /** Nơi làm việc. `location` NULL ở 24/28 dòng thật. */
  placeOf(post: PostDetail): string {
    const location = post.location;
    if (!location) {
      return '';
    }
    return [location.ward?.name, location.province?.name]
      .filter(part => !!part && part.trim() !== '')
      .join(', ');
  }
}
