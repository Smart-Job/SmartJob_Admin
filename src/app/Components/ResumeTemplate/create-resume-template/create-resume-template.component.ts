// Màn template CV, dùng cho CẢ HAI việc:
//   /resume-templates/create  -> tạo mới
//   /resume-templates/:id     -> xem chi tiết và sửa
//
// Chế độ sửa tự gọi GET /admin/resume-templates/{id} để lấy dữ liệu đầy đủ kèm
// templateHtml và version. Trước đây spec không có endpoint này nên màn hình
// phải nhận dữ liệu qua router state — nay bỏ được toàn bộ phần chống đỡ đó.
//
// Trong form có hai chế độ: BỘ DỰNG TRỰC QUAN (mặc định — tích chọn mục và
// trường, app tự sinh HTML) và HTML (gõ tay). Cả hai cùng đổ vào một chuỗi
// templateHtml và cùng một khung xem trước khổ A4.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {AfterViewInit, Component, ElementRef, OnInit, ViewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  CvLayout,
  CvLayoutSection,
  FIXED_FIELD_SECTIONS,
  LAYOUT_ACCENTS,
  createDefaultLayout,
  defaultFieldsOf,
  fieldsOfSection,
  isRepeatSection
} from '../../../Models/cvLayout';
import {ResponseBackend} from '../../../Models/response';
import {
  PROFILE_FIELDS,
  REPEAT_SOURCES,
  SECTION_CODES,
  SECTION_ITEM_CODES,
  SECTION_ITEM_FIELDS,
  TEMPLATE_CODE_PATTERN,
  ResumeTemplateDetail,
  createSampleResume
} from '../../../Models/resumeTemplate';
import {buildTemplateHtml, readLayoutFromHtml} from '../../../Services/cvTemplateBuilder';
import {TemplateIssue, checkTemplate, renderTemplate} from '../../../Services/cvTemplateRenderer';
import {ResumeTemplateService} from '../../../Services/resumeTemplateService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';

// Trường nào có ô nhập trên form thì lỗi của nó hiện ngay dưới ô, còn lại gom
// vào khung báo lỗi phía trên.
const FORM_FIELDS = ['code', 'name', 'nameEn', 'description', 'descriptionEn', 'templateHtml'];

@Component({
  selector: 'app-create-resume-template',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, MenuComponent],
  templateUrl: './create-resume-template.component.html',
  styleUrl: './create-resume-template.component.scss'
})
export class CreateResumeTemplateComponent implements OnInit, AfterViewInit {
  // Bảng tra marker, chỉ dùng ở chế độ HTML.
  readonly sectionCodes = SECTION_CODES;
  readonly repeatSources = REPEAT_SOURCES;
  readonly profileFields = PROFILE_FIELDS;
  readonly sectionItemCodes = SECTION_ITEM_CODES;
  readonly sectionItemFields = SECTION_ITEM_FIELDS;
  readonly accents = LAYOUT_ACCENTS;

  code: string = '';
  name: string = '';
  nameEn: string = '';
  description: string = '';
  descriptionEn: string = '';
  active: boolean = true;

  /** 'visual' = bộ dựng, 'html' = gõ tay. */
  mode: 'visual' | 'html' = 'visual';
  layout: CvLayout;
  templateHtml: string = '';

  /**
   * HTML đã bị sửa tay nên không còn khớp cấu hình bộ dựng. Giữ cờ này để cảnh
   * báo: đụng vào bộ dựng là phần sửa tay bị ghi đè.
   */
  htmlEdited: boolean = false;

  issues: TemplateIssue[] = [];
  emptySections: string[] = [];

  /* ---------- Chế độ sửa ---------- */

  editing: boolean = false;
  templateId: number | null = null;
  revisionNo: number | null = null;

  /** Số version cho khoá lạc quan, gửi lại trong expectedVersion khi lưu. */
  private version: number = 0;

  /** Đang tải chi tiết template. */
  loading: boolean = false;
  loadError: string = '';

  /** Bản gốc lúc mở màn, để biết cái gì THẬT SỰ đổi và khỏi gọi API vô ích. */
  private original: {
    name: string;
    nameEn: string;
    description: string;
    descriptionEn: string;
    active: boolean;
    templateHtml: string;
  } | null = null;

  /* ---------- Trạng thái form ---------- */

  formMessage: string = '';
  generalErrors: string[] = [];
  fieldErrors: {[field: string]: string} = {};

  saving: boolean = false;
  created: ResumeTemplateDetail | null = null;
  showGuide: boolean = false;

  tokenService: TokenService = new TokenService();

  @ViewChild('preview') previewFrame?: ElementRef<HTMLIFrameElement>;

  private readonly sample: any = createSampleResume();

  constructor(private http: HttpClient,
              private toast: ToastService,
              private translate: TranslateService,
              private router: Router,
              private route: ActivatedRoute) {
    this.layout = createDefaultLayout(code => this.sectionLabel(code));
    this.templateHtml = buildTemplateHtml(this.layout);
  }

  resumeTemplateService: ResumeTemplateService = new ResumeTemplateService(this.http);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      return;
    }
    this.editing = true;
    this.templateId = Number(id);
    this.loadDetail();
  }

  ngAfterViewInit(): void {
    this.refreshPreview();
  }

  private loadDetail(): void {
    const id = this.templateId;
    if (id === null) {
      return;
    }
    this.loading = true;
    this.loadError = '';

    this.resumeTemplateService.getById(id).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success && response.data) {
          this.fillFrom(response.data as ResumeTemplateDetail);
          this.refreshPreview();
        } else {
          this.loadError = response.message || this.translate.instant('tpl.loadFailed');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        if (error.status === 403) {
          this.loadError = this.translate.instant('tpl.noPermission');
        } else if (error.status === 404) {
          this.loadError = this.translate.instant('tpl.notFound');
        } else if (error.status === 0) {
          this.loadError = this.translate.instant('common.networkError');
        } else {
          this.loadError = error.error?.message ?? this.translate.instant('tpl.loadFailed');
        }
      }
    });
  }

  /** Đổ dữ liệu template vào form và dựng lại bộ dựng từ HTML đã lưu. */
  private fillFrom(item: ResumeTemplateDetail): void {
    this.code = item.code ?? '';
    this.name = item.name ?? '';
    this.nameEn = item.nameEn ?? '';
    this.description = item.description ?? '';
    this.descriptionEn = item.descriptionEn ?? '';
    this.active = item.active !== false;
    this.revisionNo = item.revisionNo ?? null;
    this.version = item.version ?? 0;
    this.templateHtml = item.templateHtml ?? '';

    // Template do bộ dựng sinh ra có cấu hình nhúng kèm; đọc lại được thì mở
    // thẳng tab Trực quan. Template viết tay thì ở lại tab HTML.
    const parsed = readLayoutFromHtml(this.templateHtml);
    if (parsed) {
      this.layout = parsed;
      this.mode = 'visual';
    } else {
      this.mode = 'html';
    }
    this.htmlEdited = this.templateHtml !== buildTemplateHtml(this.layout);

    this.original = {
      name: this.name,
      nameEn: this.nameEn,
      description: this.description,
      descriptionEn: this.descriptionEn,
      active: this.active,
      templateHtml: this.templateHtml
    };
  }

  /* ---------- Nhãn ---------- */

  sectionLabel(code: string): string {
    return this.translate.instant('tplSection.' + code);
  }

  fieldLabel(field: string): string {
    return this.translate.instant('tplField.' + field);
  }

  /* ---------- Bộ dựng trực quan ---------- */

  restFields(section: CvLayoutSection): string[] {
    return fieldsOfSection(section.code).filter(field => !section.fields.includes(field));
  }

  hasFieldPicker(section: CvLayoutSection): boolean {
    return !FIXED_FIELD_SECTIONS.includes(section.code);
  }

  canChips(section: CvLayoutSection): boolean {
    return isRepeatSection(section.code) && section.fields.length === 1;
  }

  canInline(section: CvLayoutSection): boolean {
    return isRepeatSection(section.code) && !section.chips && section.fields.length >= 2;
  }

  toggleSection(section: CvLayoutSection): void {
    section.enabled = !section.enabled;
    // Bật một mục đang trống thì mồi sẵn vài trường, đỡ phải tự nghĩ.
    if (section.enabled && !section.fields.length) {
      section.fields = defaultFieldsOf(section.code);
    }
    this.regenerate();
  }

  moveSection(index: number, step: number): void {
    const target = index + step;
    const list = this.layout.sections;
    if (target < 0 || target >= list.length) {
      return;
    }
    [list[index], list[target]] = [list[target], list[index]];
    this.regenerate();
  }

  addField(section: CvLayoutSection, field: string): void {
    section.fields = [...section.fields, field];
    this.regenerate();
  }

  removeField(section: CvLayoutSection, index: number): void {
    section.fields = section.fields.filter((_, i) => i !== index);
    if (!this.canChips(section)) {
      section.chips = false;
    }
    this.regenerate();
  }

  moveField(section: CvLayoutSection, index: number, step: number): void {
    const target = index + step;
    if (target < 0 || target >= section.fields.length) {
      return;
    }
    const fields = [...section.fields];
    [fields[index], fields[target]] = [fields[target], fields[index]];
    section.fields = fields;
    this.regenerate();
  }

  setInline(section: CvLayoutSection, value: boolean): void {
    section.inline = value;
    this.regenerate();
  }

  setChips(section: CvLayoutSection, value: boolean): void {
    section.chips = value;
    this.regenerate();
  }

  setAccent(color: string): void {
    this.layout.accentColor = color;
    this.regenerate();
  }

  /** Sinh lại HTML từ cấu hình. Mọi thay đổi trong bộ dựng đều đi qua đây. */
  regenerate(): void {
    this.templateHtml = buildTemplateHtml(this.layout);
    this.htmlEdited = false;
    this.clearFieldError('templateHtml');
    this.refreshPreview();
  }

  resetLayout(): void {
    this.layout = createDefaultLayout(code => this.sectionLabel(code));
    this.mode = 'visual';
    this.regenerate();
  }

  /* ---------- Đổi chế độ ---------- */

  setMode(mode: 'visual' | 'html'): void {
    if (mode === this.mode) {
      return;
    }
    if (mode === 'visual') {
      // HTML có thể đã bị gõ tay hoặc dán từ nơi khác. Đọc lại cấu hình nhúng
      // trong đó; không đọc được thì giữ cấu hình đang có và bật cờ cảnh báo.
      const parsed = readLayoutFromHtml(this.templateHtml);
      if (parsed) {
        this.layout = parsed;
      }
      this.htmlEdited = this.templateHtml !== buildTemplateHtml(this.layout);
    }
    this.mode = mode;
  }

  onHtmlChange(): void {
    this.htmlEdited = this.templateHtml !== buildTemplateHtml(this.layout);
    this.refreshPreview();
    this.clearFieldError('templateHtml');
  }

  clearHtml(): void {
    this.templateHtml = '';
    this.htmlEdited = true;
    this.refreshPreview();
  }

  toggleGuide(): void {
    this.showGuide = !this.showGuide;
  }

  /* ---------- Xem trước ---------- */

  private refreshPreview(): void {
    this.issues = checkTemplate(this.templateHtml);

    const result = renderTemplate(this.templateHtml, this.sample, {
      presentLabel: this.translate.instant('tpl.present')
    });
    this.emptySections = result.emptySections;

    // Xem trước chạy trong iframe có sandbox: CSS trong <style> của template
    // không được rò ra làm hỏng giao diện trang quản trị, và script (nếu ai đó
    // dán vào) không chạy. Gán thẳng thuộc tính thay vì bind [srcdoc] để không
    // phải đi qua DomSanitizer — renderer đã tự lọc thẻ và thuộc tính nguy hiểm.
    const frame = this.previewFrame?.nativeElement;
    if (frame) {
      frame.srcdoc = result.html;
    }
  }

  issueText(issue: TemplateIssue): string {
    return this.translate.instant(issue.key, {value: issue.detail});
  }

  /* ---------- Lưu ---------- */

  clearFieldError(field: string): void {
    if (this.fieldErrors[field]) {
      delete this.fieldErrors[field];
    }
  }

  /** Gợi ý code từ tên: bỏ dấu, hạ chữ thường, thay ký tự lạ bằng gạch dưới. */
  suggestCode(): void {
    const slug = this.name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 50);

    // code phải mở đầu bằng chữ cái và dài ít nhất 2 ký tự.
    this.code = /^[a-z]/.test(slug) ? slug : ('cv_' + slug).slice(0, 50);
    this.clearFieldError('code');
  }

  onSave(): void {
    this.clearErrors();

    const name = this.name.trim();

    // Mã không sửa được sau khi tạo, nên chỉ kiểm tra ở chế độ tạo mới.
    if (!this.editing && !TEMPLATE_CODE_PATTERN.test(this.code.trim())) {
      this.fieldErrors['code'] = this.translate.instant('tpl.errCode');
    }
    if (!name) {
      this.fieldErrors['name'] = this.translate.instant('tpl.errName');
    }
    if (!this.templateHtml.trim()) {
      this.fieldErrors['templateHtml'] = this.translate.instant('tpl.errHtml');
    }
    if (Object.keys(this.fieldErrors).length) {
      this.formMessage = this.translate.instant('tpl.errForm');
      this.toast.error(this.formMessage);
      return;
    }

    // API đòi quyền resume_template_manage. Chặn ngay thay vì để 401 đá người
    // dùng sang màn đăng nhập lúc đang dựng dở một template.
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('tpl.needLogin'));
      return;
    }

    if (this.editing) {
      this.saveEdit(name);
    } else {
      this.saveCreate(name);
    }
  }

  private saveCreate(name: string): void {
    this.saving = true;

    this.resumeTemplateService.create({
      code: this.code.trim(),
      name,
      nameEn: this.nameEn.trim(),
      description: this.description.trim(),
      descriptionEn: this.descriptionEn.trim(),
      active: this.active,
      templateHtml: this.templateHtml
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.saving = false;
        if (response.success) {
          this.created = response.data as ResumeTemplateDetail;
          this.toast.success(response.message || this.translate.instant('tpl.saved'));
        } else {
          this.showErrors(response);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.saving = false;
        this.showErrors(error.error, error);
      }
    });
  }

  /** Lưu bằng MỘT request PUT: nó nhận cả tên, mô tả, trạng thái và bố cục. */
  private saveEdit(name: string): void {
    const id = this.templateId;
    const before = this.original;
    if (id === null || !before) {
      return;
    }

    const nameEn = this.nameEn.trim();
    const description = this.description.trim();
    const descriptionEn = this.descriptionEn.trim();

    if (name === before.name
      && nameEn === before.nameEn
      && description === before.description
      && descriptionEn === before.descriptionEn
      && this.active === before.active
      && this.templateHtml === before.templateHtml) {
      this.toast.info(this.translate.instant('tpl.nothingChanged'));
      return;
    }

    this.saving = true;

    this.resumeTemplateService.update(id, {
      expectedVersion: this.version,
      name,
      nameEn,
      description,
      descriptionEn,
      active: this.active,
      templateHtml: this.templateHtml
    }).subscribe({
      next: (response: ResponseBackend) => {
        this.saving = false;
        if (!response.success) {
          this.showErrors(response);
          return;
        }
        // Response trả bản mới nhất, kèm version và revisionNo đã tăng. Nhận
        // lại từ đó thay vì tự đoán, nếu không lần lưu sau sẽ gửi version cũ
        // và bị backend chối vì xung đột.
        this.fillFrom(response.data as ResumeTemplateDetail);
        this.toast.success(response.message || this.translate.instant('tpl.savedEdit'));
      },
      error: (error: HttpErrorResponse) => {
        this.saving = false;
        // 409 là xung đột phiên bản: người khác đã lưu trước. Nói rõ phải tải
        // lại, đừng để người dùng bấm lưu lại mãi.
        if (error.status === 409) {
          this.formMessage = this.translate.instant('tpl.conflict');
          this.toast.error(this.formMessage);
          return;
        }
        this.showErrors(error.error, error);
      }
    });
  }

  /** Tạo tiếp một template mới, giữ nguyên bố cục đang dựng để sửa thành bản khác. */
  onCreateAnother(): void {
    this.created = null;
    this.code = '';
    this.name = '';
    this.nameEn = '';
    this.description = '';
    this.descriptionEn = '';
    this.clearErrors();
  }

  goList(): void {
    this.router.navigate(['/resume-templates']);
  }

  reload(): void {
    this.loadDetail();
  }

  private clearErrors(): void {
    this.formMessage = '';
    this.generalErrors = [];
    this.fieldErrors = {};
  }

  private showErrors(body: any, httpError?: HttpErrorResponse): void {
    this.clearErrors();

    const errors: string[] = Array.isArray(body?.errors) ? body.errors : [];
    for (const item of errors) {
      const separator = item.indexOf(':');
      const field = separator > 0 ? item.slice(0, separator).trim() : '';
      const text = separator > 0 ? item.slice(separator + 1).trim() : item;

      if (field && FORM_FIELDS.includes(field)) {
        this.fieldErrors[field] = text;
      } else {
        this.generalErrors.push(item);
      }
    }

    this.formMessage = body?.message || this.fallbackMessage(httpError);
    this.toast.error(this.formMessage, this.generalErrors);
  }

  private fallbackMessage(httpError?: HttpErrorResponse): string {
    if (httpError?.status === 0) {
      return this.translate.instant('common.networkError');
    }
    if (httpError?.status === 403) {
      return this.translate.instant('tpl.noPermission');
    }
    if (httpError && httpError.status >= 500) {
      return this.translate.instant('common.systemError');
    }
    return this.translate.instant('tpl.saveFailed');
  }
}
