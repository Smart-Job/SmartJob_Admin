// Khung xem trước A4 nằm trong *ngIf="!loading", nên nó KHÔNG tồn tại vào lúc
// dữ liệu template về. Đây là chỗ bản vẽ đầu tiên từng rơi vào hư không: mở một
// template đã lưu thì tờ giấy trống trơn cho tới khi admin chạm vào gì đó.
//
// Không bài nào trong số này kiểm "đúng màu đúng chữ" — chúng chỉ kiểm rằng tờ
// giấy có hiện ra mà không cần ai thao tác.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {createDefaultLayout, setColumns} from '../../../Models/cvLayout';
import {buildTemplateHtml} from '../../../Services/cvTemplateBuilder';
import {CreateResumeTemplateComponent} from './create-resume-template.component';

/** Nội dung iframe xem trước, hoặc chuỗi rỗng nếu chưa có thẻ nào. */
function previewOf(fixture: ComponentFixture<CreateResumeTemplateComponent>): string {
  const frame: HTMLIFrameElement | null =
    fixture.nativeElement.querySelector('iframe.paper');
  return frame?.getAttribute('srcdoc') ?? '';
}

function setup(id: string | null): ComponentFixture<CreateResumeTemplateComponent> {
  TestBed.configureTestingModule({
    imports: [CreateResumeTemplateComponent, TranslateModule.forRoot()],
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: {snapshot: {paramMap: convertToParamMap(id === null ? {} : {id})}}
      }
    ]
  });

  return TestBed.createComponent(CreateResumeTemplateComponent);
}

/** Bỏ comment cấu hình: giả lập HTML admin dán từ chỗ khác. */
function stripConfig(html: string): string {
  return html.replace(/<!--cv-builder:[^>]*-->/, '');
}

/**
 * Một bản dán chỉ có mục giới thiệu, kèm một dòng CSS và một câu viết tay mà
 * bộ dựng KHÔNG BAO GIỜ sinh ra — dấu vết để biết bản dán còn nguyên hay đã bị
 * dựng lại.
 */
const HAND_CSS = '.dau-rieng { letter-spacing: 3px }';
const HAND_TEXT = 'Dòng viết tay';

function pastedHtml(): string {
  const layout = createDefaultLayout(code => code);
  setColumns(layout, 1);
  layout.sections.forEach(section => {
    section.enabled = section.code === 'SUMMARY';
  });
  return stripConfig(buildTemplateHtml(layout))
    .replace('</style>', HAND_CSS + '</style>')
    .replace('<section', '<p class="dau-rieng">' + HAND_TEXT + '</p><section');
}

describe('CreateResumeTemplateComponent — khung xem trước', () => {

  it('màn tạo mới vẽ tờ giấy ngay, không đợi thao tác nào', () => {
    const fixture = setup(null);
    fixture.detectChanges();

    expect(previewOf(fixture)).toContain('<html');
  });

  describe('mở một template đã lưu', () => {

    let fixture: ComponentFixture<CreateResumeTemplateComponent>;
    let http: HttpTestingController;

    beforeEach(() => {
      fixture = setup('7');
      http = TestBed.inject(HttpTestingController);
      fixture.detectChanges();
    });

    /** Trả lời lệnh GET chi tiết template bằng một mẫu dựng sẵn. */
    function answer(templateHtml: string): void {
      const request = http.expectOne(url => url.url.endsWith('/admin/resume-templates/7'));
      request.flush({
        success: true,
        statusCode: 200,
        message: '',
        data: {id: 7, code: 'cu', name: 'Mẫu cũ', active: true, templateHtml}
      });
      fixture.detectChanges();
    }

    it('trong lúc tải thì chưa có khung nào — đây là lý do bản vẽ đầu bị mất', () => {
      expect(fixture.nativeElement.querySelector('iframe.paper')).toBeNull();
    });

    it('dữ liệu về là tờ giấy hiện ngay, không cần chạm vào gì', () => {
      answer(buildTemplateHtml(createDefaultLayout(code => code)));

      expect(previewOf(fixture)).toContain('<html');
    });

    it('template viết tay (không có cấu hình nhúng) cũng vẽ ra', () => {
      answer('<div class="cv-page" data-cv-format="1"><h1>Gõ tay</h1></div>');

      expect(previewOf(fixture)).toContain('Gõ tay');
    });

    it('tải hỏng thì không vẽ, và lỗi hiện ra thay vào đó', () => {
      const request = http.expectOne(url => url.url.endsWith('/admin/resume-templates/7'));
      request.flush({success: false, message: 'Hỏng'}, {status: 500, statusText: 'Server Error'});
      fixture.detectChanges();

      expect(previewOf(fixture)).toBe('');
      expect(fixture.nativeElement.querySelector('.state--bad')).not.toBeNull();
    });
  });
});

// Dán HTML vào tab HTML rồi kéo thả một cái thì bản dán biến mất, HTML nhảy về
// bản cũ: bộ dựng chỉ đọc cấu hình nhúng trong comment, không có comment thì
// nó giữ cấu hình CŨ và cú chỉnh đầu tiên sinh lại HTML từ cấu hình ấy.
describe('CreateResumeTemplateComponent — dán HTML vào', () => {

  let fixture: ComponentFixture<CreateResumeTemplateComponent>;
  let component: CreateResumeTemplateComponent;

  beforeEach(() => {
    fixture = setup(null);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /** Dán một đoạn HTML vào tab HTML rồi quay sang tab Trực quan. */
  function paste(html: string): void {
    component.setMode('html');
    component.templateHtml = html;
    component.onHtmlChange();
    component.setMode('visual');
    fixture.detectChanges();
  }

  it('HTML có marker: chỉnh một cái thì HTML vẫn là của BẢN DÁN', () => {
    paste(pastedHtml());
    expect(component.htmlSource).toBe('imported');

    // Một cú kéo bất kỳ đi qua regenerate(). Ở chế độ xếp lại, nó phải XẾP
    // trên bản dán chứ không sinh lại từ cấu hình.
    component.regenerate();

    expect(component.templateHtml).toContain('data-section-code="SUMMARY"');
    expect(component.templateHtml).not.toContain('data-section-code="EXPERIENCE"');
    // Dấu vết của bản dán: còn đây tức là không ai dựng lại nó.
    expect(component.templateHtml).toContain(HAND_CSS);
    expect(component.templateHtml).toContain(HAND_TEXT);
  });

  it('bấm sinh lại bằng bộ dựng thì mới đổi sang HTML của bộ dựng', () => {
    paste(pastedHtml());
    component.rebuildWithBuilder();

    expect(component.htmlSource).toBe('builder');
    expect(component.templateHtml).toContain('<!--cv-builder:');
    // Và vẫn hoàn tác được về bản dán.
    component.undoDropHtml();
    expect(component.templateHtml).toBe(pastedHtml());
  });

  it('HTML không đọc được: bộ dựng bị khoá, không tự ghi đè', () => {
    const foreign = '<div class="cv-page"><h1>Tự viết</h1><p>Không marker</p></div>';
    paste(foreign);

    expect(component.htmlSource).toBe('foreign');
    expect(component.templateHtml).toBe(foreign);
    // Khối chọn đường hiện ra thay cho bộ dựng.
    expect(fixture.nativeElement.querySelector('.zones, .sheet')).toBeNull();
  });

  it('bỏ HTML rồi hoàn tác thì lấy lại nguyên văn bản dán', () => {
    const foreign = '<div class="cv-page"><h1>Tự viết</h1></div>';
    paste(foreign);

    component.dropHtml();
    expect(component.htmlSource).toBe('builder');
    expect(component.templateHtml).not.toBe(foreign);

    component.undoDropHtml();
    expect(component.templateHtml).toBe(foreign);
    expect(component.mode).toBe('html');
  });
});

// Đường cuối cùng còn sót: HTML dán vào MANG THEO comment cấu hình của mẫu nó
// được chép ra. Comment giải mã được nên bộ dựng tin nó và bỏ qua cây thẻ — cú
// kéo đầu tiên sinh lại HTML của mẫu kia.
describe('CreateResumeTemplateComponent — HTML mang comment của mẫu khác', () => {

  let fixture: ComponentFixture<CreateResumeTemplateComponent>;
  let component: CreateResumeTemplateComponent;

  beforeEach(() => {
    fixture = setup(null);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /** HTML của một mẫu đầy đủ, nhưng cây thẻ đã bị cắt mất mục kinh nghiệm. */
  function trimmed(): string {
    const layout = createDefaultLayout(code => code);
    setColumns(layout, 1);
    const html = buildTemplateHtml(layout);
    return html.replace(/ *<section data-section-code="EXPERIENCE">[\s\S]*?<\/section>\n/, '');
  }

  it('cây thẻ thắng comment: mục đã bị cắt KHÔNG mọc lại', () => {
    const pasted = trimmed();
    expect(pasted).toContain('<!--cv-builder:');
    expect(pasted).not.toContain('data-section-code="EXPERIENCE"');

    component.setMode('html');
    component.templateHtml = pasted;
    component.onHtmlChange();
    component.setMode('visual');

    expect(component.htmlSource).toBe('imported');

    // Một cú chỉnh bất kỳ trong bộ dựng.
    component.regenerate();
    expect(component.templateHtml).not.toContain('data-section-code="EXPERIENCE"');
  });
});
