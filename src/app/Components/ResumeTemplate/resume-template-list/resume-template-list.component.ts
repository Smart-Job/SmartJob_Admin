// Danh sách template CV: lưới tờ giấy xem trước, tìm, lọc, bật/tắt, phân trang.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {DomSanitizer, SafeHtml} from '@angular/platform-browser';
import {FormsModule} from '@angular/forms';
import {Router, RouterLink} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {isReversedRange, rangeFromIso, rangeToExclusiveIso} from '../../../Models/dateRange';
import {PagedItems, ResponseBackend} from '../../../Models/response';
import {
  createSampleResume,
  ResumeTemplateDetail,
  ResumeTemplateSummary,
  TEMPLATE_PAGE_SIZE
} from '../../../Models/resumeTemplate';
import {AuthImageDirective} from '../../../Directives/authImage.directive';
import {renderTemplate} from '../../../Services/cvTemplateRenderer';
import {ResumeTemplateService} from '../../../Services/resumeTemplateService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {DateRangeComponent} from '../../Share/date-range/date-range.component';
import {MenuComponent} from '../../Share/menu/menu.component';

/** Giá trị của bộ lọc trạng thái. Chuỗi vì nó đi thẳng vào chip. */
type ActiveFilter = '' | 'true' | 'false';

/** Trạng thái bản xem trước của từng tờ. */
type ShotState = 'loading' | 'ready' | 'none';

@Component({
  selector: 'app-resume-template-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, MenuComponent,
    AuthImageDirective, DateRangeComponent],
  templateUrl: './resume-template-list.component.html',
  styleUrl: './resume-template-list.component.scss'
})
export class ResumeTemplateListComponent implements OnInit {
  items: ResumeTemplateSummary[] = [];

  keyword: string = '';
  activeFilter: ActiveFilter = '';
  // Khoảng ngày TẠO mẫu, giữ 'yyyy-MM-dd' của ô nhập; đổi sang mốc ISO (To LOẠI
  // TRỪ) lúc gửi. Để undefined khi trống: JSON.stringify bỏ hẳn trường đó.
  createdFrom: string = '';
  createdTo: string = '';

  page: number = 0;
  size: number = TEMPLATE_PAGE_SIZE;
  totalPages: number = 0;
  totalItems: number = 0;

  loading: boolean = false;
  loadError: string = '';

  /** Id đang gọi PATCH active. Set chứ không phải một cờ: hai ô bật cùng lúc được. */
  private busy = new Set<number>();

  /**
   * Bản xem trước dựng từ templateHtml, tra theo id của mẫu.
   *
   * Lệnh tìm kiếm KHÔNG trả templateHtml — nó trả ResumeTemplateSummaryResponse,
   * chỉ có thumbnailUrl. Mà hiện tại không mẫu nào có ảnh: cả mười bốn mẫu đều
   * có thumbnailFileId null. Nên nếu chỉ biết hiện ảnh thì cả lưới là ô giữ
   * chỗ trống. Phải lấy chi tiết từng mẫu rồi tự dựng hình.
   */
  shots: {[id: number]: SafeHtml} = {};
  shotState: {[id: number]: ShotState} = {};

  /**
   * Đánh số lần tải. Bấm trang hoặc tìm liên tục thì lệnh lấy chi tiết của lần
   * trước vẫn đang bay; thiếu dấu này là hình của trang cũ rơi vào trang mới.
   */
  private shotToken: number = 0;

  /** Dữ liệu giả để đổ vào mẫu, dùng chung một bản cho cả lưới. */
  private readonly sample: any = createSampleResume();

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private sanitizer: DomSanitizer,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  resumeTemplateService: ResumeTemplateService = new ResumeTemplateService(this.http);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    // Khoảng ngược thì backend trả 400; chặn ở đây, dòng nhắc dưới ô ngày nói lý do.
    if (this.rangeReversed) {
      return;
    }
    this.loading = true;
    this.loadError = '';

    this.resumeTemplateService.search({
      keyword: this.keyword.trim(),
      // null = lấy cả mẫu đang bật và đã tắt.
      active: this.activeFilter === '' ? null : this.activeFilter === 'true',
      createdFrom: rangeFromIso(this.createdFrom),
      createdTo: rangeToExclusiveIso(this.createdTo),
      page: this.page,
      size: this.size
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success) {
          this.readPage(response.data);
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

  /**
   * Đọc thủ công từng trường thay vì ép kiểu cả cục, để API đổi vỏ thì lưới
   * rỗng chứ không văng cả màn hình.
   */
  private readPage(data: any): void {
    const paged = (data ?? {}) as Partial<PagedItems<ResumeTemplateSummary>>;
    this.items = Array.isArray(paged.items) ? paged.items : [];
    this.totalPages = paged.totalPages ?? 0;
    this.totalItems = paged.totalItems ?? 0;
    this.page = paged.page ?? 0;
    this.loadShots();
  }

  /**
   * Lấy chi tiết từng mẫu để có templateHtml rồi dựng hình. Bắn song song và
   * điền vào khi về, nên lưới hiện ngay chứ không chờ đủ cả trang.
   *
   * Mẫu nào đã có ảnh thumbnail thì bỏ qua — ảnh rẻ hơn một lượt gọi, và đó
   * mới là đường mà backend định đi về sau.
   */
  private loadShots(): void {
    const token = ++this.shotToken;
    this.shots = {};
    this.shotState = {};

    for (const item of this.items) {
      if (item.thumbnailUrl) {
        continue;
      }
      this.shotState[item.id] = 'loading';
      this.resumeTemplateService.getById(item.id).subscribe({
        next: (response: ResponseBackend) => {
          if (token !== this.shotToken) {
            return;
          }
          const html = (response.data as ResumeTemplateDetail | undefined)?.templateHtml;
          if (!response.success || !html) {
            this.shotState[item.id] = 'none';
            return;
          }
          // Bộ dựng tự lọc thẻ và thuộc tính nguy hiểm rồi, nên chỗ này chỉ
          // còn việc nói với Angular là chuỗi đã sạch. Iframe vẫn có sandbox:
          // CSS trong <style> của mẫu không được rò ra trang quản trị.
          const result = renderTemplate(html, this.sample, {
            presentLabel: this.translate.instant('tpl.present')
          });
          this.shots[item.id] = this.sanitizer.bypassSecurityTrustHtml(result.html);
          this.shotState[item.id] = 'ready';
        },
        error: () => {
          if (token === this.shotToken) {
            this.shotState[item.id] = 'none';
          }
        }
      });
    }
  }

  private fail(message?: string, httpError?: HttpErrorResponse): void {
    this.items = [];
    this.totalPages = 0;
    this.totalItems = 0;

    if (httpError?.status === 403) {
      this.loadError = this.translate.instant('tpl.noPermission');
      return;
    }
    if (httpError?.status === 0) {
      this.loadError = this.translate.instant('common.networkError');
      return;
    }
    this.loadError = message || this.translate.instant('tplList.loadFailed');
  }

  /* ---------- Lọc và phân trang ---------- */

  /** Đổi từ khoá hoặc bộ lọc thì phải về trang đầu, nếu không sẽ xem trang trống. */
  onSearch(): void {
    this.page = 0;
    this.load();
  }

  setFilter(value: ActiveFilter): void {
    if (this.activeFilter === value) {
      return;
    }
    this.activeFilter = value;
    this.onSearch();
  }

  onClearFilters(): void {
    this.keyword = '';
    this.activeFilter = '';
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

  /* ---------- Hành động ---------- */

  onCreate(): void {
    this.router.navigate(['/resume-templates/create']);
  }

  isBusy(id: number): boolean {
    return this.busy.has(id);
  }

  /**
   * Bật / tắt ngay tại ô.
   *
   * Cập nhật tại chỗ cho nhẹ. NHƯNG nếu đang lọc theo trạng thái thì phải tải
   * lại: tắt một mẫu trong lúc lọc "đang bật" sẽ để lại một ô đã tắt nằm giữa
   * danh sách lẽ ra chỉ có mẫu đang bật, và totalItems cũng sai theo.
   */
  toggleActive(item: ResumeTemplateSummary): void {
    if (this.busy.has(item.id)) {
      return;
    }
    // API đòi quyền resume_template_manage. Chặn ngay thay vì để 401 đá người
    // dùng sang màn đăng nhập giữa lúc đang xem danh sách.
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('tpl.needLogin'));
      return;
    }

    const next = !item.active;
    this.busy.add(item.id);

    this.resumeTemplateService.setActive(item.id, next).subscribe({
      next: (response: ResponseBackend) => {
        this.busy.delete(item.id);
        if (!response.success) {
          this.toast.error(response.message || this.translate.instant('tplList.toggleFailed'));
          return;
        }

        this.toast.success(this.translate.instant(next ? 'tplList.toggledOn' : 'tplList.toggledOff'));

        if (this.activeFilter !== '') {
          this.load();
          return;
        }
        item.active = next;
      },
      error: (error: HttpErrorResponse) => {
        this.busy.delete(item.id);
        this.toast.error(error.error?.message
          ?? this.translate.instant(error.status === 403 ? 'tpl.noPermission' : 'tplList.toggleFailed'));
      }
    });
  }

  /* ---------- Trạng thái màn hình ---------- */

  get hasFilter(): boolean {
    return this.keyword.trim() !== '' || this.activeFilter !== ''
      || this.createdFrom !== '' || this.createdTo !== '';
  }

  get rangeReversed(): boolean {
    return isReversedRange(this.createdFrom, this.createdTo);
  }

  /**
   * Lưới hiện khi có kết quả, VÀ cả khi trống mà không phải do bộ lọc — lúc đó
   * lưới chỉ còn ô "+", chính là lối tạo mẫu đầu tiên.
   */
  get showGrid(): boolean {
    return !this.loading && !this.loadError && !(this.hasFilter && !this.items.length);
  }

  /** Rỗng vì bộ lọc: cần mời bỏ lọc, không phải mời tạo mẫu mới. */
  get showFilterEmpty(): boolean {
    return !this.loading && !this.loadError && this.hasFilter && !this.items.length;
  }
}
