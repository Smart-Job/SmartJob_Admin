// Soát bộ sinh templateHtml của bộ dựng kéo thả.
//
// Hai việc dễ sai và im lặng: (1) cấu hình nhúng trong template đã lưu là bản
// CŨ, thiếu trường mới thêm — thiếu một trường mà cứ dựng thì CV in ra chữ
// "undefined" ngay trong CSS; (2) tiêu đề do admin gõ có thể chứa "--" hoặc ">"
// và cắt đứt comment HTML, làm mất luôn cấu hình. Mỗi thứ một bài kiểm tra.

import {
  CvLayout,
  createDefaultLayout,
  joinLists,
  normalizeLayout,
  setColumns,
  splitLists
} from '../Models/cvLayout';
import {
  buildTemplateHtml,
  importLayoutFromHtml,
  readLayoutFromHtml,
  rearrangeHtml,
  zonesInHtml
} from './cvTemplateBuilder';

function freshLayout(): CvLayout {
  return createDefaultLayout(code => 'Mục ' + code);
}

/** Template bỏ comment cấu hình — tức phần thật sự in ra CV. */
function visible(html: string): string {
  const open = html.indexOf('<!--cv-builder:');
  if (open < 0) {
    return html;
  }
  const close = html.indexOf('-->', open) + 4;
  return html.slice(0, open) + html.slice(close);
}

/** Lớp của các cột trong .cv-cols, theo đúng thứ tự trên cây thẻ. */
function columnOrder(html: string): string[] {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  const cols = holder.querySelector('.cv-cols');
  return Array.from(cols?.children ?? []).map(node => node.className);
}

/** Mã mục theo đúng thứ tự xuất hiện trong chuỗi HTML. */
function codesIn(html: string): string[] {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  return Array.from(holder.querySelectorAll('[data-section-code]'))
    .map(node => node.getAttribute('data-section-code') ?? '');
}

describe('cvTemplateBuilder', () => {

  it('template luôn có root marker và khối style', () => {
    const html = buildTemplateHtml(freshLayout());
    expect(html).toContain('data-cv-format="1"');
    expect(html).toContain('<style>');
  });

  it('chỉ in ra mục đang bật, theo đúng thứ tự trong cấu hình', () => {
    const layout = freshLayout();
    setColumns(layout, 1);
    const on = layout.sections.filter(section => section.enabled).map(section => section.code);
    expect(codesIn(buildTemplateHtml(layout))).toEqual(on);
  });

  it('mục lặp không chọn trường nào thì không in ra', () => {
    const layout = freshLayout();
    setColumns(layout, 1);
    const target = layout.sections.find(section => section.code === 'EXPERIENCE')!;
    target.fields = [];
    expect(codesIn(buildTemplateHtml(layout))).not.toContain('EXPERIENCE');
  });

  describe('hai cột', () => {

    it('cột phụ bên trái thì nó đứng trước cột chính trong HTML', () => {
      const layout = freshLayout();
      setColumns(layout, 2);
      layout.sidePosition = 'left';
      const html = buildTemplateHtml(layout);

      expect(html).toContain('class="cv-cols"');
      expect(columnOrder(html)).toEqual(['cv-side', 'cv-main']);
    });

    it('cột phụ bên phải thì cột chính đứng trước', () => {
      const layout = freshLayout();
      setColumns(layout, 2);
      layout.sidePosition = 'right';
      expect(columnOrder(buildTemplateHtml(layout))).toEqual(['cv-main', 'cv-side']);
    });

    it('bề rộng cột phụ đi vào CSS', () => {
      const layout = freshLayout();
      setColumns(layout, 2);
      layout.sideWidth = 38;
      expect(buildTemplateHtml(layout)).toContain('flex: 0 0 38%');
    });

    it('cột phụ rỗng thì không bọc .cv-cols, tránh để lại dải trắng', () => {
      const layout = freshLayout();
      setColumns(layout, 2);
      layout.sections.forEach(section => {
        if (section.zone === 'side') {
          section.enabled = false;
        }
      });
      const html = buildTemplateHtml(layout);

      expect(html).not.toContain('cv-cols');
      expect(codesIn(html).length).toBeGreaterThan(0);
    });

    it('dồn về một cột thì giữ thứ tự đang thấy: trên, rồi cột phụ, rồi cột chính', () => {
      const layout = freshLayout();
      setColumns(layout, 2);
      layout.sidePosition = 'left';

      const seen = [
        ...layout.sections.filter(section => section.zone === 'top'),
        ...layout.sections.filter(section => section.zone === 'side'),
        ...layout.sections.filter(section => section.zone === 'main')
      ].map(section => section.code);

      setColumns(layout, 1);
      expect(layout.sections.map(section => section.code)).toEqual(seen);
    });
  });

  describe('cấu hình nhúng trong template', () => {

    it('dựng rồi đọc lại được nguyên vẹn', () => {
      const layout = freshLayout();
      setColumns(layout, 2);
      layout.fontKey = 'serif';
      layout.fontSize = 14;
      layout.headingStyle = 'bar';

      expect(readLayoutFromHtml(buildTemplateHtml(layout))).toEqual(layout);
    });

    it('tiêu đề chứa "--" hoặc ">" không cắt đứt comment', () => {
      const layout = freshLayout();
      const target = layout.sections.find(section => section.code === 'EXPERIENCE')!;
      target.heading = 'Kinh nghiệm --> "chính"';

      const parsed = readLayoutFromHtml(buildTemplateHtml(layout));
      expect(parsed).not.toBeNull();
      expect(parsed!.sections.find(section => section.code === 'EXPERIENCE')!.heading)
        .toBe('Kinh nghiệm --> "chính"');
    });

    it('template viết tay (không có cấu hình) thì trả null', () => {
      expect(readLayoutFromHtml('<div class="cv-page"><h1>Gõ tay</h1></div>')).toBeNull();
    });

    it('cấu hình của bản cũ được bù đủ trường, không để lại undefined', () => {
      // Đúng hình dạng mà bản trước của bộ dựng đã lưu: không có columns, zone,
      // fontKey, fontSize, headingStyle.
      const old = {
        accentColor: '#D02020',
        sections: [
          {code: 'PERSONAL', enabled: true, heading: 'Cá nhân', fields: ['fullName'], inline: true, chips: false}
        ]
      };
      const bytes = new TextEncoder().encode(JSON.stringify(old));
      let binary = '';
      bytes.forEach(byte => {
        binary += String.fromCharCode(byte);
      });
      const html = `<div class="cv-page"><!--cv-builder:${btoa(binary)}--></div>`;

      const parsed = readLayoutFromHtml(html);
      expect(parsed).not.toBeNull();
      expect(parsed!.columns).toBe(1);
      expect(parsed!.sections[0].zone).toBe('main');
      expect(parsed!.fontKey).toBeTruthy();

      // Và dựng lại được, không có "undefined" lọt vào CSS.
      expect(buildTemplateHtml(parsed!)).not.toContain('undefined');
    });

    it('cỡ chữ và bề rộng cột ngoài khoảng cho phép bị kéo về trong khoảng', () => {
      const layout = freshLayout();
      layout.fontSize = 99;
      layout.sideWidth = 2;

      const fixed = normalizeLayout(layout);
      expect(fixed.fontSize).toBeLessThanOrEqual(15);
      expect(fixed.sideWidth).toBeGreaterThanOrEqual(26);
    });
  });

  describe('bốn danh sách của màn hình', () => {

    it('tách ra rồi gộp lại thì template không đổi', () => {
      const layout = freshLayout();
      setColumns(layout, 2);
      const html = buildTemplateHtml(layout);
      const before = layout.sections.map(section => section.code + ':' + section.zone).sort();

      joinLists(layout, splitLists(layout));

      // Phép gộp CỐ Ý xếp lại mảng theo thứ tự đọc của tờ CV (dải trên, rồi hai
      // cột), nên thứ tự từng ô trong mảng có thể khác. Thứ phải giữ nguyên là
      // mỗi mục ở đúng vùng của nó — và quan trọng hơn cả: template in ra y hệt.
      expect(layout.sections.map(section => section.code + ':' + section.zone).sort())
        .toEqual(before);
      // So phần thấy được, bỏ comment cấu hình: cấu hình ghi lại mảng theo thứ
      // tự mới nên chuỗi base64 khác, còn tờ CV in ra thì phải y hệt.
      expect(visible(buildTemplateHtml(layout))).toBe(visible(html));
    });

    it('kéo một mục sang kho là tắt nó, kéo ra là bật lại', () => {
      const layout = freshLayout();
      setColumns(layout, 1);
      const lists = splitLists(layout);
      const moved = lists.main[2];

      lists.main.splice(2, 1);
      lists.off.push(moved);
      joinLists(layout, lists);
      expect(moved.enabled).toBeFalse();
      expect(codesIn(buildTemplateHtml(layout))).not.toContain(moved.code);

      const again = splitLists(layout);
      again.off.splice(again.off.indexOf(moved), 1);
      again.main.unshift(moved);
      joinLists(layout, again);
      expect(moved.enabled).toBeTrue();
      expect(codesIn(buildTemplateHtml(layout))[0]).toBe(moved.code);
    });
  });

  // Dán HTML vào tab HTML rồi kéo thả một cái thì bản dán từng biến mất: bộ
  // dựng chỉ đọc được cấu hình nhúng trong comment, không có comment thì nó
  // giữ cấu hình CŨ và cú kéo đầu tiên sinh lại HTML từ cấu hình ấy.
  describe('đọc ngược HTML không có cấu hình nhúng', () => {

    /** Cấu hình hai cột, đổi hết mọi nút của khung tờ giấy. */
    function dressed(): CvLayout {
      const layout = freshLayout();
      setColumns(layout, 2);
      layout.sidePosition = 'right';
      layout.accentColor = '#1D4ED8';
      layout.fontKey = 'serif';
      layout.fontSize = 14;
      layout.headingStyle = 'bar';
      layout.sideWidth = 38;
      return layout;
    }

    it('HTML không có marker mục nào thì trả null, để màn hình còn hỏi', () => {
      const html = '<div class="cv-page"><h1>Gõ tay</h1><p>Không marker</p></div>';
      expect(importLayoutFromHtml(html, freshLayout())).toBeNull();
    });

    it('dựng lại từ bản đọc được thì in ra ĐÚNG các mục của bản dán', () => {
      const pasted = freshLayout();
      setColumns(pasted, 1);
      pasted.sections.forEach(section => {
        section.enabled = ['SUMMARY', 'EXPERIENCE', 'EDUCATION'].includes(section.code);
      });
      const html = visible(buildTemplateHtml(pasted));

      // fallback là một cấu hình KHÁC HẲN — nếu bộ đọc bỏ qua bản dán thì kết
      // quả sẽ ra theo cái này.
      const imported = importLayoutFromHtml(html, dressed());
      expect(imported).not.toBeNull();
      expect(codesIn(buildTemplateHtml(imported!))).toEqual(codesIn(html));
    });

    it('giữ vùng, thứ tự và bên của cột phụ', () => {
      const source = dressed();
      const html = visible(buildTemplateHtml(source));

      const imported = importLayoutFromHtml(html, freshLayout())!;
      const zoneOf = (layout: CvLayout, code: string) =>
        layout.sections.find(section => section.code === code)!.zone;

      expect(imported.columns).toBe(2);
      expect(imported.sidePosition).toBe('right');
      source.sections.filter(section => section.enabled).forEach(section => {
        expect(zoneOf(imported, section.code)).toBe(section.zone);
      });
    });

    it('moi được màu, bộ chữ, cỡ chữ, kiểu tiêu đề và bề rộng cột phụ từ CSS', () => {
      const html = visible(buildTemplateHtml(dressed()));
      const imported = importLayoutFromHtml(html, freshLayout())!;

      expect(imported.accentColor.toUpperCase()).toBe('#1D4ED8');
      expect(imported.fontKey).toBe('serif');
      expect(imported.fontSize).toBe(14);
      expect(imported.headingStyle).toBe('bar');
      expect(imported.sideWidth).toBe(38);
    });

    it('giữ trường đã chọn và thứ tự của chúng', () => {
      const source = freshLayout();
      setColumns(source, 1);
      const target = source.sections.find(section => section.code === 'EXPERIENCE')!;
      target.fields = ['position', 'companyName', 'description'];
      target.inline = false;
      const html = visible(buildTemplateHtml(source));

      const imported = importLayoutFromHtml(html, freshLayout())!;
      expect(imported.sections.find(section => section.code === 'EXPERIENCE')!.fields)
        .toEqual(['position', 'companyName', 'description']);
    });

    it('mục kiểu chuỗi thẻ tròn đọc lại vẫn là thẻ tròn', () => {
      const source = freshLayout();
      setColumns(source, 1);
      const skill = source.sections.find(section => section.code === 'SKILL')!;
      skill.fields = [skill.fields[0]];
      skill.chips = true;
      const html = visible(buildTemplateHtml(source));

      const read = importLayoutFromHtml(html, freshLayout())!
        .sections.find(section => section.code === 'SKILL')!;
      expect(read.chips).toBeTrue();
      expect(read.fields).toEqual([skill.fields[0]]);
    });

    it('mục không có trong HTML vẫn còn trong kho, ở trạng thái tắt', () => {
      const source = freshLayout();
      setColumns(source, 1);
      source.sections.forEach(section => {
        section.enabled = section.code === 'SUMMARY';
      });
      const html = visible(buildTemplateHtml(source));

      const imported = importLayoutFromHtml(html, freshLayout())!;
      const off = imported.sections.filter(section => !section.enabled);
      expect(off.length).toBe(imported.sections.length - 1);
      // Còn trong cấu hình thì admin mới kéo chúng ra khỏi kho được.
      expect(off.some(section => section.code === 'EXPERIENCE')).toBeTrue();
    });

    it('mã mục lạ bị bỏ qua chứ không làm hỏng cả bản đọc', () => {
      const html = `<div class="cv-page">
        <section data-section-code="KHONG_CO_THAT"><h2>Lạ</h2></section>
        <section data-section-code="SUMMARY"><h2>Giới thiệu</h2>
          <div data-field="profile.summary"></div></section>
      </div>`;

      const imported = importLayoutFromHtml(html, freshLayout())!;
      expect(imported.sections.some(section => section.code === 'KHONG_CO_THAT')).toBeFalse();
      expect(imported.sections.find(section => section.code === 'SUMMARY')!.heading)
        .toBe('Giới thiệu');
    });
  });

  // Sinh lại HTML từ cấu hình sẽ thay sạch CSS riêng và chữ viết tay trong bản
  // dán. Với HTML không do bộ dựng sinh, kéo thả chỉ được DI CHUYỂN thẻ mục.
  describe('xếp lại ngay trên HTML dán vào', () => {

    const PASTED = [
      '<div class="cv-page" data-cv-format="1">',
      '  <style>.cv-page { color: tomato } .dau-rieng { letter-spacing: 3px }</style>',
      '  <p class="loi-ngo">Viết tay, không phải marker</p>',
      '  <div class="cv-cols">',
      '    <aside class="cv-side">',
      '      <section data-section-code="SKILL"><h2 class="dau-rieng">Kỹ năng</h2>',
      '        <div class="tags"><span data-repeat="skills" data-field="name"></span></div>',
      '      </section>',
      '    </aside>',
      '    <div class="cv-main">',
      '      <section data-section-code="EXPERIENCE"><h2>Kinh nghiệm</h2>',
      '        <article data-repeat="experiences"><div class="row">',
      '          <strong data-field="position"></strong></div></article>',
      '      </section>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    function layoutOf(html: string): CvLayout {
      return importLayoutFromHtml(html, freshLayout())!;
    }

    function parse(html: string): HTMLDivElement {
      const holder = document.createElement('div');
      holder.innerHTML = html;
      return holder;
    }

    it('giữ nguyên CSS riêng, thẻ bọc và chữ viết tay', () => {
      const out = rearrangeHtml(PASTED, layoutOf(PASTED));

      expect(out).toContain('letter-spacing: 3px');
      expect(out).toContain('color: tomato');
      expect(out).toContain('class="dau-rieng"');
      expect(out).toContain('Viết tay, không phải marker');
    });

    it('kéo mục sang cột khác thì THẺ di chuyển, không ai dựng lại nó', () => {
      const layout = layoutOf(PASTED);
      layout.sections.find(section => section.code === 'SKILL')!.zone = 'main';
      const holder = parse(rearrangeHtml(PASTED, layout));

      expect(holder.querySelector('.cv-main [data-section-code="SKILL"]')).not.toBeNull();
      // Thẻ cũ đi theo luôn, kể cả lớp riêng trên tiêu đề của nó.
      expect(holder.querySelector('[data-section-code="SKILL"] .dau-rieng')).not.toBeNull();
      // Cột phụ rỗng thì bỏ cả thẻ bọc, không để lại dải trắng.
      expect(holder.querySelector('.cv-side')).toBeNull();
    });

    it('ẩn mục là xoá thẻ; bật lại thì lấy từ bản gốc nên có lại nguyên vẹn', () => {
      const layout = layoutOf(PASTED);
      const skill = layout.sections.find(section => section.code === 'SKILL')!;

      skill.enabled = false;
      expect(rearrangeHtml(PASTED, layout)).not.toContain('data-section-code="SKILL"');

      skill.enabled = true;
      expect(rearrangeHtml(PASTED, layout)).toContain('class="dau-rieng"');
    });

    it('bỏ comment cấu hình cũ: nó không còn đúng với cây thẻ nữa', () => {
      const source = freshLayout();
      setColumns(source, 1);
      const built = buildTemplateHtml(source);
      expect(built).toContain('<!--cv-builder:');

      expect(rearrangeHtml(built, source)).not.toContain('<!--cv-builder:');
    });
  });

  // Bản HTML thật admin đưa: tự viết, KHÔNG dùng tên lớp nào của bộ dựng. Vùng
  // là <main> và <aside class="side"> nằm trong một lưới .body, còn khối đầu
  // trang là <header class="hero"> đứng ngay dưới thẻ trang.
  describe('HTML tự viết, thẻ bọc đặt tên riêng', () => {

    const SLATE = [
      '<div class="cv-page cv-slate" data-cv-format="1">',
      '  <style>.cv-slate .hero{background:#12243a}.cv-slate .side{border-left:1px solid #d8e1ed}</style>',
      '  <header class="hero" data-section-code="PERSONAL">',
      '    <div class="eyebrow">Curriculum vitae</div>',
      '    <h1 data-field="profile.fullName"></h1>',
      '    <p class="headline" data-field="profile.headline"></p>',
      '  </header>',
      '  <div class="body">',
      '    <main>',
      '      <section data-section-code="SUMMARY"><h2>Hồ sơ chuyên môn</h2>',
      '        <div class="summary" data-field="profile.summary"></div></section>',
      '      <section data-section-code="EXPERIENCE"><h2>Kinh nghiệm</h2>',
      '        <article data-repeat="experiences"><h3 data-field="position"></h3></article></section>',
      '      <section data-section-code="PROJECT"><h2>Dự án tiêu biểu</h2>',
      '        <article data-repeat="projects"><h3 data-field="name"></h3></article></section>',
      '      <section data-section-code="EDUCATION"><h2>Học vấn</h2>',
      '        <article data-repeat="educations"><h3 data-field="schoolName"></h3></article></section>',
      '    </main>',
      '    <aside class="side">',
      '      <section data-section-code="SKILL"><h2>Kỹ năng</h2>',
      '        <ul class="taglist"><li data-repeat="skills" data-field="name"></li></ul></section>',
      '      <section data-section-code="CERTIFICATE"><h2>Chứng chỉ</h2>',
      '        <article data-repeat="certificates"><h3 data-field="name"></h3></article></section>',
      '      <section data-section-code="LANGUAGE"><h2>Ngoại ngữ</h2>',
      '        <article data-repeat="languages"><h3 data-field="languageName"></h3></article></section>',
      '    </aside>',
      '  </div>',
      '</div>'
    ].join('\n');

    function parse(html: string): HTMLDivElement {
      const holder = document.createElement('div');
      holder.innerHTML = html;
      return holder;
    }

    function layoutOf(): CvLayout {
      return importLayoutFromHtml(SLATE, freshLayout())!;
    }

    function zoneOf(layout: CvLayout, code: string): string {
      return layout.sections.find(section => section.code === code)!.zone;
    }

    it('chia vùng theo thẻ cha có thật, không theo tên lớp của bộ dựng', () => {
      const layout = layoutOf();

      expect(zoneOf(layout, 'PERSONAL')).toBe('top');
      expect(zoneOf(layout, 'EXPERIENCE')).toBe('main');
      expect(zoneOf(layout, 'EDUCATION')).toBe('main');
      expect(zoneOf(layout, 'SKILL')).toBe('side');
      expect(zoneOf(layout, 'LANGUAGE')).toBe('side');
      expect(layout.sidePosition).toBe('right');
      // Phải báo nhiều cột, nếu không màn hình chỉ hiện MỘT vùng để thả.
      expect(layout.columns).toBe(2);
      expect(zonesInHtml(SLATE)).toEqual(['top', 'main', 'side']);
    });

    it('xếp lại mà không đổi gì thì HTML giữ nguyên bộ khung', () => {
      const holder = parse(rearrangeHtml(SLATE, layoutOf()));

      expect(holder.querySelector('.cv-page > .hero[data-section-code="PERSONAL"]')).not.toBeNull();
      expect(holder.querySelectorAll('.body > main > [data-section-code]').length).toBe(4);
      expect(holder.querySelectorAll('.body > aside.side > [data-section-code]').length).toBe(3);
      // Khối đầu trang vẫn đứng TRƯỚC lưới hai cột.
      const page = holder.querySelector('.cv-page')!;
      expect(page.children[1].className).toBe('hero');
      expect(holder.querySelector('.eyebrow')).not.toBeNull();
    });

    it('kéo một mục từ cột phụ sang cột chính: thẻ sang đúng <main>', () => {
      const layout = layoutOf();
      layout.sections.find(section => section.code === 'CERTIFICATE')!.zone = 'main';
      const holder = parse(rearrangeHtml(SLATE, layout));

      expect(holder.querySelector('main > [data-section-code="CERTIFICATE"]')).not.toBeNull();
      expect(holder.querySelectorAll('aside.side > [data-section-code]').length).toBe(2);
      // Lớp riêng trên thẻ đi theo, không ai dựng lại nó.
      expect(holder.querySelector('aside.side')).not.toBeNull();
    });

    it('dọn sạch cột phụ thì bỏ luôn thẻ <aside>, không để lại dải trắng', () => {
      const layout = layoutOf();
      layout.sections
        .filter(section => section.zone === 'side')
        .forEach(section => {
          section.zone = 'main';
        });
      const holder = parse(rearrangeHtml(SLATE, layout));

      expect(holder.querySelector('aside.side')).toBeNull();
      expect(holder.querySelectorAll('main > [data-section-code]').length).toBe(7);
    });

    it('ẩn khối đầu trang thì chỉ mất nó, lưới hai cột còn nguyên', () => {
      const layout = layoutOf();
      layout.sections.find(section => section.code === 'PERSONAL')!.enabled = false;
      const holder = parse(rearrangeHtml(SLATE, layout));

      expect(holder.querySelector('[data-section-code="PERSONAL"]')).toBeNull();
      expect(holder.querySelector('.body > main')).not.toBeNull();
      expect(holder.querySelector('.body > aside.side')).not.toBeNull();
    });

    it('giữ nguyên khối style tự viết', () => {
      const out = rearrangeHtml(SLATE, layoutOf());

      expect(out).toContain('background:#12243a');
      expect(out).toContain('border-left:1px solid #d8e1ed');
    });
  });
});
