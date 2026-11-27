// Màn template CV, dùng cho CẢ HAI việc:
//   /resume-templates/create  -> tạo mới
//   /resume-templates/:id     -> xem chi tiết và sửa
//
// Chế độ sửa tự gọi GET /admin/resume-templates/{id} để lấy dữ liệu đầy đủ kèm
// templateHtml và version.
//
// Trong form có hai chế độ: BỘ DỰNG KÉO THẢ (mặc định — kéo mục vào vùng, kéo
// trường vào mục, app tự sinh HTML) và HTML (gõ tay, cho người biết marker).
// Cả hai cùng đổ vào một chuỗi templateHtml và cùng một khung xem trước khổ A4.
//
// Vì sao kéo thả chứ không phải ô tích: dựng một mẫu CV là việc BỐ CỤC — mục
// nào trên, mục nào sang cột phụ — mà một cột ô tích kèm hai mũi tên lên xuống
// thì không nói được điều đó. Kho mục bên cạnh gộp luôn việc chọn thành phần
// vào cùng động tác: kéo ra là bật, kéo vào là tắt.

import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
  transferArrayItem
} from '@angular/cdk/drag-drop';
import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {
  AfterViewChecked,
  AfterViewInit,
  Component,
  ElementRef,
  OnInit,
  ViewChild
} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {
  CvLayout,
  CvLayoutSection,
  FIXED_FIELD_SECTIONS,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  HEADING_STYLES,
  HeadingStyle,
  LAYOUT_ACCENTS,
  LAYOUT_FONTS,
  LayoutZone,
  SIDE_WIDTH_MAX,
  SIDE_WIDTH_MIN,
  ZoneLists,
  createDefaultLayout,
  defaultFieldsOf,
  fieldsOfSection,
  isRepeatSection,
  joinLists,
  setColumns,
  splitLists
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
import {
  buildTemplateHtml,
  importLayoutFromHtml,
  readLayoutFromHtml,
  rearrangeHtml,
  zonesInHtml
} from '../../../Services/cvTemplateBuilder';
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
  imports: [CommonModule, FormsModule, TranslateModule, DragDropModule, MenuComponent],
  templateUrl: './create-resume-template.component.html',
  styleUrl: './create-resume-template.component.scss'
})
export class CreateResumeTemplateComponent
  implements OnInit, AfterViewInit, AfterViewChecked {
  // Bảng tra marker, chỉ dùng ở chế độ HTML.
  readonly sectionCodes = SECTION_CODES;
  readonly repeatSources = REPEAT_SOURCES;
  readonly profileFields = PROFILE_FIELDS;
  readonly sectionItemCodes = SECTION_ITEM_CODES;
  readonly sectionItemFields = SECTION_ITEM_FIELDS;

  readonly accents = LAYOUT_ACCENTS;
  readonly fonts = LAYOUT_FONTS;
  readonly headingStyles = HEADING_STYLES;
  readonly sideWidthMin = SIDE_WIDTH_MIN;
  readonly sideWidthMax = SIDE_WIDTH_MAX;
  readonly fontSizeMin = FONT_SIZE_MIN;
  readonly fontSizeMax = FONT_SIZE_MAX;

  code: string = '';
  name: string = '';
  nameEn: string = '';
  description: string = '';
  descriptionEn: string = '';
  active: boolean = true;

  /** 'visual' = bộ dựng kéo thả, 'html' = gõ tay. */
  mode: 'visual' | 'html' = 'visual';
  layout: CvLayout;
  templateHtml: string = '';

  /**
   * Bốn danh sách gắn vào các vùng kéo thả. CDK sửa thẳng trên các mảng này,
   * nên chúng phải là mảng THẬT, không phải hàm trả về mảng mới mỗi lần gọi —
   * mảng mới mỗi vòng kiểm tra thay đổi thì cú thả không ghi vào đâu cả.
   */
  lists: ZoneLists = {top: [], main: [], side: [], off: []};

  /**
   * Các trường chưa dùng của từng mục, tra theo mã mục. Cũng phải là mảng thật
   * vì nó là một vùng thả.
   */
  fieldPool: {[code: string]: string[]} = {};

  /** Mục đang mở bảng tuỳ chọn. Mặc định thẻ nào cũng gọn một dòng. */
  openSection: string = '';

  /**
   * HTML đã bị sửa tay nên không còn khớp cấu hình bộ dựng. Giữ cờ này để cảnh
   * báo: đụng vào bộ dựng là phần sửa tay bị ghi đè.
   */
  htmlEdited: boolean = false;

  /**
   * HTML đang có ở đâu ra.
   *
   * - `builder`: do bộ dựng sinh, hoặc đọc được cấu hình nhúng trong đó.
   * - `imported`: không có cấu hình nhúng, nhưng đọc được các mục từ marker.
   * - `foreign`: không đọc được gì. Bộ dựng bị KHOÁ ở trạng thái này: một cú
   *   kéo sẽ sinh lại HTML từ cấu hình cũ và nuốt mất bản dán.
   */
  htmlSource: 'builder' | 'imported' | 'foreign' = 'builder';

  /** Số mục đọc được ở lần nhập gần nhất, để nói trong câu cảnh báo. */
  importedCount: number = 0;

  /** HTML vừa bị bỏ đi, giữ lại để hoàn tác. */
  discardedHtml: string = '';

  /**
   * Bản HTML gốc để xếp lại, khi HTML không do bộ dựng sinh ra.
   *
   * Luôn xếp từ bản này chứ không xếp chồng lên kết quả lần trước: mục ẩn bị
   * xoá hẳn khỏi cây thẻ, xếp chồng thì bật lại không còn gì để bật.
   */
  private baseHtml: string = '';

  /** Các vùng có thật trong HTML đang xếp lại. Rỗng khi dùng bộ dựng. */
  private importedZones: LayoutZone[] = [];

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

  /** Bản vẽ mới nhất và cờ "chưa vẽ xong". Xem paintPreview. */
  private previewHtml = '';
  private previewPending = false;

  private readonly sample = createSampleResume();

  constructor(private http: HttpClient,
              private toast: ToastService,
              private translate: TranslateService,
              private router: Router,
              private route: ActivatedRoute) {
    this.layout = createDefaultLayout(code => this.sectionLabel(code));
    this.refreshLists();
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

  /**
   * Vẽ nốt bản còn treo khi thẻ iframe vừa xuất hiện.
   *
   * Khung xem trước nằm trong `*ngIf="!loading && !loadError"`. Mở một template
   * đã lưu thì lúc dữ liệu về, `loading` thành false và lệnh vẽ chạy NGAY trong
   * nhịp đó — thẻ iframe còn chưa được Angular dựng, nên bản vẽ đầu tiên rơi
   * vào `undefined` và tờ giấy trống cho tới khi admin chạm vào gì đó.
   */
  ngAfterViewChecked(): void {
    this.paintPreview();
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

    // Mẫu do bộ dựng sinh ra có cấu hình nhúng kèm. Mẫu cũ thì không, nhưng
    // vẫn đọc được các mục từ marker — chỉ khi cả hai đường đều tắc mới ở lại
    // tab HTML.
    this.adoptHtml();
    this.mode = this.htmlSource === 'foreign' ? 'html' : 'visual';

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

  zoneLabel(zone: LayoutZone): string {
    // Mẫu một cột thì gọi "cột chính" là nói thừa: không có cột nào khác.
    if (this.layout.columns === 1 && zone === 'main') {
      return this.translate.instant('tpl.zone.all');
    }
    return this.translate.instant('tpl.zone.' + zone);
  }

  /* ---------- Bộ dựng: dựng lại các danh sách ---------- */

  /**
   * Dựng lại bốn danh sách vùng và kho trường từ cấu hình.
   *
   * Gọi sau MỖI lần cấu hình đổi hình dạng (đổi số cột, đổi bên cột phụ, nạp
   * template khác). Không gọi trong lúc kéo thả: CDK đang giữ chính các mảng đó.
   */
  private refreshLists(): void {
    this.lists = splitLists(this.layout);
    this.fieldPool = {};
    for (const section of this.layout.sections) {
      this.fieldPool[section.code] = fieldsOfSection(section.code)
        .filter(field => !section.fields.includes(field));
    }
  }

  /** Dựng lại kho trường của một mục sau khi danh sách trường của nó đổi. */
  private refreshPool(section: CvLayoutSection): void {
    this.fieldPool[section.code] = fieldsOfSection(section.code)
      .filter(field => !section.fields.includes(field));
  }

  /** Các vùng đang hiện trên màn hình, theo đúng thứ tự trái phải của tờ CV. */
  get zones(): LayoutZone[] {
    // Xếp lại trên HTML dán vào: chỉ hiện vùng CÓ THẬT trong đó. Vẽ ra một ô
    // "cột phụ" mà HTML không có thẻ bọc nào cho nó là mời admin thả vào chỗ
    // không tồn tại, rồi mục lặng lẽ rơi về cột chính.
    if (this.htmlSource === 'imported' && this.importedZones.length) {
      return this.importedZones;
    }
    if (this.layout.columns === 1) {
      return ['main'];
    }
    return this.layout.sidePosition === 'left' ? ['top', 'side', 'main'] : ['top', 'main', 'side'];
  }

  /**
   * Bề rộng hai cột của bản đồ, theo đúng tỉ lệ sẽ in ra tờ CV.
   *
   * Dùng `fr` chứ không dùng `%`: khoảng cách giữa hai cột cộng vào 100% là
   * tràn hàng, còn `fr` thì trừ khoảng cách ra rồi mới chia.
   */
  get sheetColumns(): string {
    if (!this.zones.includes('side')) {
      return 'minmax(0, 1fr)';
    }
    const side = this.layout.sideWidth;
    return this.layout.sidePosition === 'left'
      ? `${side}fr ${100 - side}fr`
      : `${100 - side}fr ${side}fr`;
  }

  listOf(zone: LayoutZone): CvLayoutSection[] {
    return this.lists[zone];
  }

  /* ---------- Bộ dựng: kéo thả mục ---------- */

  /**
   * Thả một thẻ mục. Bốn vùng nằm trong cùng một nhóm nên chỗ nào cũng thả
   * được; vùng nào nhận thì cấu hình ghi theo vùng ấy.
   */
  onSectionDrop(event: CdkDragDrop<CvLayoutSection[]>): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(event.previousContainer.data, event.container.data,
        event.previousIndex, event.currentIndex);
    }

    const moved = event.container.data[event.currentIndex];
    // Mục kéo ra khỏi kho mà chưa chọn trường nào thì mồi sẵn vài trường: một
    // mục rỗng không in ra gì cả, và người kéo sẽ tưởng cú kéo không ăn.
    if (moved && this.lists.off.indexOf(moved) < 0 && !moved.fields.length) {
      moved.fields = defaultFieldsOf(moved.code);
      this.refreshPool(moved);
    }

    joinLists(this.layout, this.lists);
    this.regenerate();
  }

  /**
   * Di chuyển mục bằng bàn phím: lên/xuống đổi thứ tự trong vùng, Alt + sang
   * trái/phải đổi vùng.
   *
   * CDK không kéo được bằng bàn phím, nên nếu chỉ có chuột thì cả bố cục trở
   * thành vùng không ai dùng bàn phím chạm tới được.
   */
  onSectionKey(event: KeyboardEvent, zone: keyof ZoneLists, index: number): void {
    const list = this.lists[zone];
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;

    if (step) {
      const target = index + step;
      if (target < 0 || target >= list.length) {
        return;
      }
      event.preventDefault();
      moveItemInArray(list, index, target);
      joinLists(this.layout, this.lists);
      this.regenerate();
      this.keepFocus(event);
      return;
    }

    const side = event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight');
    // Kho mục không nằm trên tờ CV nên không có "vùng bên cạnh" nào để sang.
    if (!side || this.layout.columns === 1 || zone === 'off') {
      return;
    }
    event.preventDefault();
    // Đi qua đúng các vùng đang hiện, không phải ba vùng cố định: HTML dán
    // vào có thể chỉ có hai.
    const ring = this.zones;
    const next = ring[(ring.indexOf(zone) + (event.key === 'ArrowLeft' ? ring.length - 1 : 1)) % ring.length];
    transferArrayItem(list, this.lists[next], index, this.lists[next].length);
    joinLists(this.layout, this.lists);
    this.regenerate();
  }

  /**
   * Giữ con trỏ bàn phím trên đúng tay nắm vừa bấm. Angular dựng lại danh sách
   * nên phần tử cũ bị thay, mất tiêu điểm và nhịp sau không bấm tiếp được.
   */
  private keepFocus(event: KeyboardEvent): void {
    const handle = event.target as HTMLElement | null;
    const key = handle?.getAttribute('data-handle');
    if (!key) {
      return;
    }
    setTimeout(() => {
      const again = document.querySelector<HTMLElement>(`[data-handle="${key}"]`);
      again?.focus();
    });
  }

  /** Bật / tắt một mục bằng nút, tương đương kéo thẻ vào hoặc ra khỏi kho. */
  toggleSection(section: CvLayoutSection): void {
    const from = this.listFor(section);
    // Bật lại thì mục về đúng vùng nó từng nằm; mẫu một cột chỉ có một vùng.
    const to = section.enabled ? this.lists.off : this.lists[section.zone];
    const index = from.indexOf(section);
    if (index < 0) {
      return;
    }

    transferArrayItem(from, to, index, to.length);
    if (!section.enabled && !section.fields.length) {
      section.fields = defaultFieldsOf(section.code);
      this.refreshPool(section);
    }
    joinLists(this.layout, this.lists);
    this.regenerate();
  }

  private listFor(section: CvLayoutSection): CvLayoutSection[] {
    for (const name of ['top', 'main', 'side', 'off'] as (keyof ZoneLists)[]) {
      const list = this.lists[name];
      if (list.indexOf(section) >= 0) {
        return list;
      }
    }
    return this.lists.off;
  }

  toggleOpen(section: CvLayoutSection): void {
    // Ở chế độ xếp lại không sửa được trường: sửa trường là phải sinh lại HTML.
    if (this.htmlSource !== 'builder') {
      return;
    }
    this.openSection = this.openSection === section.code ? '' : section.code;
  }

  closeSection(): void {
    this.openSection = '';
  }

  /** Mục đang mở để chỉnh, hoặc null. Bảng chỉnh nằm dưới bản đồ. */
  get openSectionObj(): CvLayoutSection | null {
    if (!this.openSection) {
      return null;
    }
    return this.layout.sections.find(section => section.code === this.openSection) ?? null;
  }

  /* ---------- Bộ dựng: kéo thả trường ---------- */

  hasFieldPicker(section: CvLayoutSection): boolean {
    return !FIXED_FIELD_SECTIONS.includes(section.code);
  }

  poolOf(section: CvLayoutSection): string[] {
    return this.fieldPool[section.code] ?? [];
  }

  /** Thả một trường: giữa hàng đã chọn và kho trường của chính mục đó. */
  onFieldDrop(event: CdkDragDrop<string[]>, section: CvLayoutSection): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
    } else {
      transferArrayItem(event.previousContainer.data, event.container.data,
        event.previousIndex, event.currentIndex);
    }
    this.afterFieldChange(section);
  }

  addField(section: CvLayoutSection, field: string): void {
    const pool = this.fieldPool[section.code] ?? [];
    const index = pool.indexOf(field);
    if (index >= 0) {
      pool.splice(index, 1);
    }
    section.fields = [...section.fields, field];
    this.afterFieldChange(section);
  }

  removeField(section: CvLayoutSection, index: number): void {
    const field = section.fields[index];
    section.fields = section.fields.filter((_, i) => i !== index);
    // Trả trường về kho theo đúng thứ tự gốc, để kho không bị xáo mỗi lần bỏ ra.
    const all = fieldsOfSection(section.code);
    const pool = [...(this.fieldPool[section.code] ?? []), field]
      .sort((a, b) => all.indexOf(a) - all.indexOf(b));
    this.fieldPool[section.code] = pool;
    this.afterFieldChange(section);
  }

  /** Đổi thứ tự trường bằng bàn phím. */
  onFieldKey(event: KeyboardEvent, section: CvLayoutSection, index: number): void {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    const target = index + step;
    if (!step || target < 0 || target >= section.fields.length) {
      return;
    }
    event.preventDefault();
    const fields = [...section.fields];
    [fields[index], fields[target]] = [fields[target], fields[index]];
    section.fields = fields;
    this.afterFieldChange(section);
    this.keepFocus(event);
  }

  /** Hai tuỳ chọn hiển thị chỉ có nghĩa với một số cách chọn trường. */
  private afterFieldChange(section: CvLayoutSection): void {
    if (!this.canChips(section)) {
      section.chips = false;
    }
    this.regenerate();
  }

  canChips(section: CvLayoutSection): boolean {
    return isRepeatSection(section.code) && section.fields.length === 1;
  }

  canInline(section: CvLayoutSection): boolean {
    return isRepeatSection(section.code) && !section.chips && section.fields.length >= 2;
  }

  setInline(section: CvLayoutSection, value: boolean): void {
    section.inline = value;
    this.regenerate();
  }

  setChips(section: CvLayoutSection, value: boolean): void {
    section.chips = value;
    this.regenerate();
  }

  /* ---------- Bộ dựng: khung và kiểu chữ ---------- */

  setColumnCount(columns: 1 | 2): void {
    if (this.layout.columns === columns) {
      return;
    }
    setColumns(this.layout, columns);
    this.refreshLists();
    this.regenerate();
  }

  setSidePosition(position: 'left' | 'right'): void {
    if (this.layout.sidePosition === position) {
      return;
    }
    this.layout.sidePosition = position;
    // Thứ tự in phụ thuộc bên của cột phụ, nên gộp lại rồi tách ra lần nữa.
    joinLists(this.layout, this.lists);
    this.refreshLists();
    this.regenerate();
  }

  setAccent(color: string): void {
    this.layout.accentColor = color;
    this.regenerate();
  }

  setFont(key: string): void {
    this.layout.fontKey = key;
    this.regenerate();
  }

  setHeadingStyle(style: HeadingStyle): void {
    this.layout.headingStyle = style;
    this.regenerate();
  }

  setSideTint(value: boolean): void {
    this.layout.sideTint = value;
    this.regenerate();
  }

  /**
   * Dựng lại HTML sau mỗi thay đổi trong bộ dựng.
   *
   * HAI đường, và chọn sai đường là mất bài của admin:
   *
   * - HTML do bộ dựng sinh: sinh lại toàn bộ từ cấu hình, như cũ.
   * - HTML dán vào hoặc viết tay: chỉ XẾP LẠI thẻ mục ngay trên bản gốc. Sinh
   *   lại ở đây là thay sạch CSS riêng và chữ viết tay trong bản dán — đúng
   *   cái "kéo một cái là HTML nhảy về bản khác".
   */
  regenerate(): void {
    if (this.htmlSource === 'imported' && this.baseHtml) {
      this.templateHtml = rearrangeHtml(this.baseHtml, this.layout);
    } else {
      this.templateHtml = buildTemplateHtml(this.layout);
      this.htmlSource = 'builder';
      this.htmlEdited = false;
    }

    this.clearFieldError('templateHtml');
    this.refreshPreview();
  }

  /**
   * Bỏ chế độ xếp lại, chuyển hẳn sang bộ dựng.
   *
   * Admin phải tự bấm: đây là lúc CSS riêng trong HTML bị thay, không được tự
   * ý làm thay họ.
   */
  rebuildWithBuilder(): void {
    this.discardedHtml = this.templateHtml;
    this.htmlSource = 'builder';
    this.baseHtml = '';
    this.importedZones = [];
    this.regenerate();
  }

  /**
   * Nhận HTML đang có vào bộ dựng, bằng đường tốt nhất còn đi được.
   *
   * Đây là chỗ sửa lỗi "dán HTML vào rồi kéo một cái là nó nhảy về bản cũ":
   * trước đây chỉ có đường đọc cấu hình nhúng, dán HTML không mang cấu hình
   * thì bộ dựng giữ nguyên cấu hình CŨ và cú kéo đầu tiên sinh lại HTML từ đó.
   */
  private adoptHtml(): void {
    const parsed = readLayoutFromHtml(this.templateHtml);

    // Comment cấu hình CHỈ là lối tắt, và chỉ dùng được khi nó còn dựng ra
    // đúng chuỗi HTML đang có. HTML chép từ mẫu khác mang theo comment của mẫu
    // ấy; tin vào comment là cú kéo đầu tiên sinh lại HTML của mẫu ấy và nuốt
    // mất bản dán. Cây thẻ mới là bản mới nhất.
    if (parsed && this.templateHtml === buildTemplateHtml(parsed)) {
      this.layout = parsed;
      this.htmlSource = 'builder';
      this.baseHtml = '';
      this.importedZones = [];
    } else {
      // Cấu hình nhúng (nếu có) làm nền cho những thứ không đọc được từ cây
      // thẻ, nhưng cây thẻ vẫn quyết định mục nào nằm đâu.
      const imported = importLayoutFromHtml(this.templateHtml, parsed ?? this.layout);
      if (imported) {
        this.layout = imported;
        this.importedCount = imported.sections.filter(section => section.enabled).length;
        this.htmlSource = 'imported';
        this.baseHtml = this.templateHtml;
        this.importedZones = zonesInHtml(this.templateHtml);
      } else {
        this.htmlSource = 'foreign';
        this.baseHtml = '';
        this.importedZones = [];
      }
    }

    this.openSection = '';
    this.refreshLists();
    this.htmlEdited = this.templateHtml !== buildTemplateHtml(this.layout);
  }

  /**
   * Bỏ HTML không đọc được, quay về bộ dựng. Bản bỏ đi được giữ lại nguyên
   * văn: đây là thứ duy nhất chặn việc mất trắng một bản dán dài.
   */
  dropHtml(): void {
    this.discardedHtml = this.templateHtml;
    this.regenerate();
  }

  /** Lấy lại HTML đã bỏ và về tab HTML. */
  undoDropHtml(): void {
    if (!this.discardedHtml) {
      return;
    }
    this.templateHtml = this.discardedHtml;
    this.discardedHtml = '';
    this.mode = 'html';
    this.adoptHtml();
    this.refreshPreview();
  }

  resetLayout(): void {
    this.layout = createDefaultLayout(code => this.sectionLabel(code));
    this.mode = 'visual';
    this.refreshLists();
    this.regenerate();
  }

  /* ---------- Đổi chế độ ---------- */

  setMode(mode: 'visual' | 'html'): void {
    if (mode === this.mode) {
      return;
    }
    if (mode === 'visual') {
      // HTML có thể vừa bị gõ tay hoặc dán từ nơi khác: nhận nó vào bộ dựng
      // trước đã, để cú kéo đầu tiên làm việc trên ĐÚNG bản đang thấy.
      this.adoptHtml();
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
    this.previewHtml = result.html;
    this.previewPending = true;
    this.paintPreview();
  }

  /** Đổ bản vẽ đang treo vào iframe, nếu thẻ đã có và bản ấy chưa được vẽ. */
  private paintPreview(): void {
    const frame = this.previewFrame?.nativeElement;
    if (!frame || !this.previewPending) {
      return;
    }
    this.previewPending = false;
    frame.srcdoc = this.previewHtml;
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

  private showErrors(body: unknown, httpError?: HttpErrorResponse): void {
    this.clearErrors();

    const payload = body as {errors?: unknown; message?: string} | null | undefined;
    const errors: string[] = Array.isArray(payload?.errors) ? payload.errors : [];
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

    this.formMessage = payload?.message || this.fallbackMessage(httpError);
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
