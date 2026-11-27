// Sinh templateHtml từ cấu hình bố cục, và đọc ngược cấu hình ra khỏi HTML.
//
// Backend không có cột nào để chứa cấu hình của bộ dựng, nên cấu hình được
// nhúng vào một comment ở đầu template. Mở lại là đọc nguyên vẹn, không phải
// suy ngược từ marker.

import {
  CvLayout,
  CvLayoutSection,
  HeadingStyle,
  LAYOUT_FONTS,
  LayoutZone,
  defaultFieldsOf,
  fieldsOfSection,
  isRepeatSection,
  normalizeLayout,
  sectionsOfZone
} from '../Models/cvLayout';
import {AVATAR_FIELD, SECTION_CODES, SECTION_ITEM_PREFIX} from '../Models/resumeTemplate';

const CONFIG_PREFIX = 'cv-builder:';

/** Trường chứa HTML sẵn (đoạn văn), phải để nguyên khối chứ không phải một dòng. */
const RICH_FIELDS = ['description', 'summary'];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ---------- Nhúng / đọc cấu hình ---------- */

// Mã hoá base64 chứ không nhét JSON thẳng vào comment: tiêu đề do admin gõ có
// thể chứa "--" hoặc ">" và sẽ cắt đứt comment HTML. base64 chỉ gồm A-Za-z0-9+/=
// nên an toàn tuyệt đối. Đi qua TextEncoder vì tiêu đề có tiếng Việt, btoa
// thuần sẽ vỡ ở ký tự ngoài Latin-1.
function encodeConfig(layout: CvLayout): string {
  const bytes = new TextEncoder().encode(JSON.stringify(layout));
  let binary = '';
  bytes.forEach(byte => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function decodeConfig(encoded: string): CvLayout | null {
  try {
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    // Cấu hình có thể do bản cũ của bộ dựng sinh ra: bù đủ trường rồi mới trả.
    return isLayout(parsed) ? normalizeLayout(parsed) : null;
  } catch {
    return null;
  }
}

/** Soát hình dạng tối thiểu: cấu hình nằm trong HTML nên có thể bị sửa tay. */
/** Một mục trong cấu hình, trước khi biết chắc nó đúng hình dạng. */
interface RawSection {
  code?: unknown;
  heading?: unknown;
  enabled?: unknown;
  fields?: unknown;
}

function isLayout(value: unknown): value is CvLayout {
  const layout = value as {accentColor?: unknown; sections?: unknown} | null | undefined;
  if (!layout || typeof layout.accentColor !== 'string' || !Array.isArray(layout.sections)) {
    return false;
  }
  const known: unknown[] = SECTION_CODES.map(item => item.code);
  return layout.sections.every((section: RawSection | null) =>
    section
    && known.includes(section.code)
    && typeof section.heading === 'string'
    && typeof section.enabled === 'boolean'
    && Array.isArray(section.fields)
    && section.fields.every((field: unknown) => typeof field === 'string'));
}

/**
 * Đọc cấu hình bộ dựng ra khỏi templateHtml. Trả null nếu HTML không phải do
 * bộ dựng sinh ra (template viết tay) — lúc đó màn hình ở lại chế độ HTML.
 */
export function readLayoutFromHtml(templateHtml: string): CvLayout | null {
  const match = new RegExp('<!--' + CONFIG_PREFIX + '([A-Za-z0-9+/=]+)-->').exec(templateHtml);
  return match ? decodeConfig(match[1]) : null;
}

/* ---------- Kiểu chữ và màu ---------- */

function fontStack(key: string): string {
  const font = LAYOUT_FONTS.find(item => item.key === key) ?? LAYOUT_FONTS[0];
  return font.stack;
}

/** Màu nhấn pha loãng, dùng cho nền cột phụ và nền tiêu đề. */
function tint(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map(char => char + char).join('')
    : clean;
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value) || full.length !== 6) {
    return `rgba(0, 0, 0, ${alpha})`;
  }
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

/** Phần CSS riêng của kiểu tiêu đề. Phần chung nằm ở styleBlock. */
function headingCss(layout: CvLayout): string {
  const accent = layout.accentColor;
  switch (layout.headingStyle) {
    case 'plain':
      return '';
    case 'bar':
      return `border-left: 3px solid ${accent}; padding-left: 9px;`;
    case 'soft':
      return `padding: 5px 9px; border-radius: 4px; background: ${tint(accent, .1)};`;
    default:
      return 'padding-bottom: 5px; border-bottom: 1px solid #E5E7EB;';
  }
}

/**
 * Khối <style> của template.
 *
 * `twoCols` là CÓ THẬT SỰ dựng hai cột hay không, chứ không phải layout.columns:
 * mẫu hai cột mà một cột rỗng thì bộ sinh không bọc .cv-cols, và lúc đó CSS của
 * hai cột là ba luật không khớp thẻ nào — chúng nằm lại trong template và theo
 * nó ra mọi CV dựng từ mẫu này.
 */
function styleBlock(layout: CvLayout, twoCols: boolean): string {
  const accent = layout.accentColor;
  const base = layout.fontSize;
  const family = fontStack(layout.fontKey);

  const columnCss = twoCols
    ? `
    .cv-page .cv-cols { display: flex; gap: 26px; align-items: stretch; margin-top: 22px; }
    .cv-page .cv-main { flex: 1 1 auto; min-width: 0; }
    .cv-page .cv-side { flex: 0 0 ${layout.sideWidth}%; min-width: 0;${
      layout.sideTint
        ? ` padding: 2px 16px 16px; border-radius: 6px; background: ${tint(accent, .07)};`
        : ''
    } }
    .cv-page .cv-main > :first-child,
    .cv-page .cv-side > :first-child { margin-top: ${layout.sideTint ? '18px' : '0'}; }`
    : '';

  return `  <style>
    .cv-page { padding: 46px 52px; font-family: ${family};
               font-size: ${base}px; line-height: 1.55; color: #1A1F16; }
    .cv-page .avatar { float: right; width: 96px; height: 120px; margin: 0 0 10px 16px;
                       object-fit: cover; border-radius: 4px; }
    .cv-page h1 { margin: 0 0 3px; font-size: ${base + 12}px; letter-spacing: -.02em; }
    .cv-page .headline { margin: 0 0 10px; font-size: ${base + 1}px; color: ${accent}; }
    .cv-page .contact { margin: 0; padding: 0; list-style: none;
                        font-size: ${base - 1}px; color: #6B7280; }
    .cv-page .contact li { display: inline; }
    .cv-page .contact li:not(:last-child)::after { content: " \\00b7 "; }
    .cv-page section { margin-top: 22px; }
    .cv-page h2 { margin: 0 0 9px; font-size: ${base - 1}px;
                  letter-spacing: .08em; text-transform: uppercase; color: ${accent};
                  ${headingCss(layout)} }
    .cv-page article { margin-bottom: 13px; break-inside: avoid; }
    .cv-page .row { display: flex; justify-content: space-between; gap: 12px; }
    .cv-page .row strong { font-size: ${base + .5}px; }
    .cv-page .when { flex: none; font-size: ${base - 1}px; color: #6B7280; }
    .cv-page .sub { margin: 1px 0 4px; font-size: ${base - .5}px; color: #6B7280; }
    .cv-page p { margin: 0; }
    .cv-page .tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .cv-page .tags span { padding: 3px 10px; font-size: ${base - 1}px;
                          background: #F3F4F6; border-radius: 999px; }${columnCss}
  </style>`;
}

/* ---------- Sinh từng mục ---------- */

/** Một dòng nội dung bên trong vùng lặp. */
function fieldLine(field: string, indent: string): string {
  const cls = RICH_FIELDS.includes(field) ? '' : ' class="sub"';
  return `${indent}<div${cls} data-field="${field}"></div>`;
}

function personalSection(section: CvLayoutSection, indent: string): string {
  const lines = [`${indent}<header data-section-code="PERSONAL">`];

  // Ảnh là thẻ <img>, không phải một dòng chữ như các trường khác. Bộ kết xuất
  // đặt src cho nó, và GỠ hẳn thẻ khi CV chưa có ảnh — nên mẫu không bao giờ
  // in ra một ô ảnh vỡ.
  if (section.fields.includes(AVATAR_FIELD)) {
    lines.push(`${indent}  <img class="avatar" data-field="${AVATAR_FIELD}" alt=""/>`);
  }

  if (section.fields.includes('fullName')) {
    lines.push(`${indent}  <h1 data-field="profile.fullName"></h1>`);
  }
  if (section.fields.includes('headline')) {
    lines.push(`${indent}  <p class="headline" data-field="profile.headline"></p>`);
  }

  // Mọi trường còn lại thành một dòng liên hệ, ngăn nhau bằng dấu giữa.
  const contact = section.fields.filter(
    field => field !== 'fullName' && field !== 'headline' && field !== AVATAR_FIELD);
  if (contact.length) {
    lines.push(`${indent}  <ul class="contact">`);
    contact.forEach(field => lines.push(`${indent}    <li data-field="profile.${field}"></li>`));
    lines.push(`${indent}  </ul>`);
  }

  lines.push(`${indent}</header>`);
  return lines.join('\n');
}

function summarySection(section: CvLayoutSection, indent: string): string {
  return [
    `${indent}<section data-section-code="SUMMARY">`,
    `${indent}  <h2>${escapeHtml(section.heading)}</h2>`,
    `${indent}  <div data-field="profile.summary"></div>`,
    `${indent}</section>`
  ].join('\n');
}

function repeatSection(section: CvLayoutSection, expression: string, indent: string): string {
  const lines = [
    `${indent}<section data-section-code="${section.code}">`,
    `${indent}  <h2>${escapeHtml(section.heading)}</h2>`
  ];

  // Một trường + bật chips: chuỗi thẻ tròn. Thẻ vừa lặp vừa là trường — engine
  // render xử lý được trường hợp này.
  if (section.chips && section.fields.length === 1) {
    lines.push(`${indent}  <div class="tags">`);
    lines.push(`${indent}    <span data-repeat="${expression}" data-field="${section.fields[0]}"></span>`);
    lines.push(`${indent}  </div>`);
    lines.push(`${indent}</section>`);
    return lines.join('\n');
  }

  lines.push(`${indent}  <article data-repeat="${expression}">`);

  const [first, second, ...rest] = section.fields;

  if (first) {
    lines.push(`${indent}    <div class="row">`);
    lines.push(`${indent}      <strong data-field="${first}"></strong>`);
    if (section.inline && second) {
      lines.push(`${indent}      <span class="when" data-field="${second}"></span>`);
    }
    lines.push(`${indent}    </div>`);
  }
  if (second && !section.inline) {
    lines.push(fieldLine(second, `${indent}    `));
  }
  rest.forEach(field => lines.push(fieldLine(field, `${indent}    `)));

  lines.push(`${indent}  </article>`);
  lines.push(`${indent}</section>`);
  return lines.join('\n');
}

/** Biểu thức data-repeat của một mã mục. */
function repeatExpression(code: string): string {
  const info = SECTION_CODES.find(item => item.code === code);
  return info ? info.source : code.toLowerCase();
}

function renderSection(section: CvLayoutSection, indent: string): string {
  if (section.code === 'PERSONAL') {
    return personalSection(section, indent);
  }
  if (section.code === 'SUMMARY') {
    return summarySection(section, indent);
  }
  return repeatSection(section, repeatExpression(section.code), indent);
}

/** Mục có đủ dữ liệu để in ra hay không: bật, và có trường (nếu là mục lặp). */
function printable(section: CvLayoutSection): boolean {
  return section.enabled && (section.fields.length > 0 || !isRepeatSection(section.code));
}

function renderZone(layout: CvLayout, zone: 'top' | 'main' | 'side', indent: string): string[] {
  return sectionsOfZone(layout, zone)
    .filter(printable)
    .map(section => renderSection(section, indent));
}

/**
 * Sinh templateHtml từ cấu hình. Đây là chuỗi gửi lên backend, nên nó phải tự
 * đứng được: có root marker, có style, và cấu hình nhúng kèm để mở lại sửa.
 */
export function buildTemplateHtml(layout: CvLayout): string {
  // Dựng phần thân TRƯỚC khối style, vì chỉ sau khi dựng mới biết có thật sự
  // thành hai cột hay không — và khối style phụ thuộc vào điều đó.
  const body: string[] = [];
  let twoCols = false;

  if (layout.columns === 1) {
    body.push(...renderZone(layout, 'main', '  '));
  } else {
    body.push(...renderZone(layout, 'top', '  '));

    const main = renderZone(layout, 'main', '      ');
    const side = renderZone(layout, 'side', '      ');
    twoCols = main.length > 0 && side.length > 0;

    if (twoCols) {
      const mainBlock = [`    <div class="cv-main">`, ...main, `    </div>`];
      const sideBlock = [`    <aside class="cv-side">`, ...side, `    </aside>`];

      body.push(`  <div class="cv-cols">`);
      body.push(...(layout.sidePosition === 'left'
        ? [...sideBlock, ...mainBlock]
        : [...mainBlock, ...sideBlock]));
      body.push(`  </div>`);
    } else {
      // Một cột trống thì không bọc vào .cv-cols: để nguyên là tờ CV có một
      // dải trắng rộng bằng cột phụ mà không ai hiểu vì sao.
      const kept = main.length ? main : side;
      body.push(...kept.map(block => block.replace(/^ {4}/gm, '')));
    }
  }

  return [
    `<div class="cv-page" data-cv-format="1">`,
    `  <!--${CONFIG_PREFIX}${encodeConfig(layout)}-->`,
    styleBlock(layout, twoCols),
    ...body,
    `</div>`,
    ''
  ].join('\n');
}

/* ---------- Đọc ngược HTML không có cấu hình nhúng ---------- */

/** Bỏ trùng, giữ thứ tự xuất hiện. */
function unique(values: string[]): string[] {
  return values.filter((value, index) => values.indexOf(value) === index);
}

/** Nhóm 1 của khớp đầu tiên, hoặc null. */
function pick(text: string, pattern: RegExp): string | null {
  const match = pattern.exec(text);
  return match ? match[1] : null;
}

/**
 * Phần thân của luật CSS kết thúc bằng `selector`.
 *
 * `\s*\{` bắt buộc dấu ngoặc đứng ngay sau tên, nên `.cv-side { ... }` khớp
 * còn `.cv-side > :first-child { ... }` thì không.
 */
function cssRule(style: string, selector: string): string {
  const escaped = selector.replace(/\./g, '\\.');
  return pick(style, new RegExp(escaped + '\\s*\\{([^}]*)\\}')) ?? '';
}

/** Ba vùng của một bản HTML, trỏ tới chính thẻ bọc có thật trong đó. */
interface ZonePlan {
  top: Element | null;
  main: Element;
  side: Element | null;
}

/**
 * Chia các mục trong HTML thành vùng, theo CHÍNH thẻ cha của chúng.
 *
 * KHÔNG dò theo `.cv-main` / `.cv-side`: đó là tên lớp của bộ dựng, còn HTML
 * dán từ chỗ khác đặt tên gì cũng được (`<main>`, `<aside class="side">`).
 * Dò theo tên lớp là gặp HTML lạ thì dồn hết về một vùng, rồi lúc xếp lại thì
 * cắm mục thẳng vào thẻ gốc và phá tan thẻ bọc của họ.
 *
 * Luật: nhóm đông mục nhất là **cột chính**; nhóm nào BỌC nó là **dải trên**
 * (thường là chính thẻ trang, nơi khối đầu trang nằm); nhóm còn lại là **cột
 * phụ**.
 */
function zonePlan(page: Element): ZonePlan {
  const groups: Element[] = [];
  const counts = new Map<Element, number>();

  page.querySelectorAll('[data-section-code]').forEach(node => {
    const parent = node.parentElement ?? page;
    if (!counts.has(parent)) {
      groups.push(parent);
    }
    counts.set(parent, (counts.get(parent) ?? 0) + 1);
  });

  const main = groups.reduce(
    (best, group) => mainScore(group, counts) > mainScore(best, counts) ? group : best,
    groups[0] ?? page);
  const top = groups.find(group => group !== main && group.contains(main)) ?? null;
  const side = groups.find(group => group !== main && group !== top) ?? null;

  return {top, main, side};
}

/**
 * Thẻ bọc này trông giống cột phụ tới mức nào.
 *
 * Chỉ đếm số mục là chưa đủ: mẫu hai cột có thể chia 1 bên 1, và lúc hoà thì
 * cột phụ thắng vì nó đứng trước trong cây thẻ. Thẻ tự nhận mình là lề (thẻ
 * aside, hay lớp mang chữ "side") thì không được làm cột chính, trừ khi nó
 * đông mục hơn hẳn.
 */
function mainScore(group: Element, counts: Map<Element, number>): number {
  const name = (group.getAttribute('class') ?? '') + ' ' + group.tagName.toLowerCase();
  const sideish = /(^|[\s-])(aside|side|sidebar)([\s-]|$)/i.test(name);
  return (sideish ? 0 : 1000) + (counts.get(group) ?? 0);
}

function zoneOfNode(node: Element, plan: ZonePlan): LayoutZone {
  const parent = node.parentElement;
  if (parent && parent === plan.side) {
    return 'side';
  }
  if (parent && parent === plan.top) {
    return 'top';
  }
  return 'main';
}

/** Các vùng CÓ THẬT trong một bản HTML, theo thứ tự trái phải của tờ giấy. */
export function zonesInHtml(html: string): LayoutZone[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const page = doc.querySelector('.cv-page') ?? doc.body;
  const plan = zonePlan(page);
  const sides: LayoutZone[] = plan.side && sideFirst(plan) ? ['side', 'main'] : ['main', 'side'];

  return [
    ...(plan.top ? ['top' as LayoutZone] : []),
    ...sides.filter(zone => zone === 'main' || plan.side)
  ];
}

/** Cột phụ đứng trước cột chính trong cây thẻ hay không. */
function sideFirst(plan: ZonePlan): boolean {
  if (!plan.side) {
    return false;
  }
  const where = plan.main.compareDocumentPosition(plan.side);
  return (where & Node.DOCUMENT_POSITION_PRECEDING) !== 0;
}



/** Đoán kiểu tiêu đề từ luật CSS của h2. Thứ tự xét theo headingCss(). */
function headingStyleOf(css: string): HeadingStyle | null {
  if (!css) {
    return null;
  }
  if (css.includes('border-left')) {
    return 'bar';
  }
  if (css.includes('border-radius')) {
    return 'soft';
  }
  if (css.includes('border-bottom')) {
    return 'line';
  }
  return 'plain';
}

/** Dựng một mục từ thẻ mang data-section-code. */
function sectionFromNode(node: Element, code: string, plan: ZonePlan,
                         base: CvLayoutSection | undefined): CvLayoutSection {
  const allowed = fieldsOfSection(code);
  let fields = base ? base.fields : defaultFieldsOf(code);
  let inline = base ? base.inline : true;
  let chips = base ? base.chips : false;

  if (code === 'PERSONAL') {
    const read = unique(Array.from(node.querySelectorAll('[data-field]'))
      .map(item => (item.getAttribute('data-field') ?? '').replace(/^profile\./, ''))
      .filter(field => allowed.includes(field)));
    if (read.length) {
      fields = read;
    }
  } else if (isRepeatSection(code)) {
    const repeat = node.querySelector('[data-repeat]');
    const own = repeat?.getAttribute('data-field') ?? '';

    if (own && allowed.includes(own)) {
      // Trường nằm ngay trên thẻ lặp: đây là kiểu chuỗi thẻ tròn.
      fields = [own];
      chips = true;
      inline = false;
    } else if (repeat) {
      fields = unique(Array.from(repeat.querySelectorAll('[data-field]'))
        .map(item => item.getAttribute('data-field') ?? '')
        .filter(field => allowed.includes(field)));
      chips = false;
      inline = !!repeat.querySelector('.when');
    }
  }

  return {
    code,
    enabled: true,
    heading: node.querySelector('h2')?.textContent?.trim() || (base ? base.heading : code),
    fields,
    inline,
    chips,
    zone: zoneOfNode(node, plan)
  };
}

/**
 * Dựng cấu hình từ chính các marker trong HTML, dùng khi HTML KHÔNG mang
 * comment cấu hình: admin dán HTML từ chỗ khác, hoặc mẫu viết tay từ trước khi
 * có bộ dựng.
 *
 * Trước đây gặp HTML như vậy thì bộ dựng vẫn giữ cấu hình đang có, nên cú kéo
 * đầu tiên sinh lại HTML theo cấu hình CŨ và bản dán biến mất không dấu vết.
 *
 * Đọc được tới đâu lấy tới đó: thứ tự mục, vùng, tiêu đề, trường, số cột và
 * bên cột phụ lấy từ cây thẻ; màu nhấn, bộ chữ, cỡ chữ, kiểu tiêu đề moi từ
 * khối style. Thứ nào không đọc được thì giữ theo `fallback`.
 *
 * Trả null khi HTML không có marker mục nào — lúc đó không có gì để dựng, và
 * màn hình phải hỏi admin chứ không được tự ghi đè.
 */
export function importLayoutFromHtml(html: string, fallback: CvLayout): CvLayout | null {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const known = SECTION_CODES.map(item => item.code);

  // Theo đúng thứ tự xuất hiện. Mã lạ và mã lặp lại bị bỏ qua.
  const found = new Map<string, Element>();
  doc.querySelectorAll('[data-section-code]').forEach(node => {
    const code = node.getAttribute('data-section-code') ?? '';
    if (known.includes(code) && !found.has(code)) {
      found.set(code, node);
    }
  });
  if (!found.size) {
    return null;
  }

  const page = doc.querySelector('.cv-page') ?? doc.body;
  const plan = zonePlan(page);
  // Có dải trên hoặc cột phụ thì màn hình phải hiện nhiều vùng, nếu không
  // admin không kéo mục qua lại giữa chúng được.
  const columns: 1 | 2 = plan.top || plan.side ? 2 : 1;
  const style = doc.querySelector('style')?.textContent ?? '';
  const sideCss = cssRule(style, '.cv-side');
  const previous = new Map(fallback.sections.map(section => [section.code, section]));

  const sections: CvLayoutSection[] = [];
  found.forEach((node, code) => {
    sections.push(sectionFromNode(node, code, plan, previous.get(code)));
  });

  // Mục không có trong HTML vẫn phải nằm trong cấu hình, ở trạng thái tắt —
  // nếu không admin không còn kéo được chúng ra khỏi kho nữa.
  known.filter(code => !found.has(code)).forEach(code => {
    const base = previous.get(code);
    sections.push({
      code,
      enabled: false,
      heading: base ? base.heading : code,
      fields: base ? base.fields : defaultFieldsOf(code),
      inline: base ? base.inline : true,
      chips: base ? base.chips : false,
      zone: base ? base.zone : 'main'
    });
  });

  return normalizeLayout({
    accentColor: pick(cssRule(style, '.headline'), /color:\s*(#[0-9A-Fa-f]{3,8})/)
      ?? fallback.accentColor,
    columns,
    sidePosition: plan.side ? (sideFirst(plan) ? 'left' : 'right') : fallback.sidePosition,
    sideWidth: Number(pick(sideCss, /flex:\s*0 0 ([\d.]+)%/) ?? fallback.sideWidth),
    sideTint: sideCss ? /background:\s*rgba/.test(sideCss) : fallback.sideTint,
    fontKey: LAYOUT_FONTS.find(font => style.includes(font.stack))?.key ?? fallback.fontKey,
    fontSize: Number(pick(cssRule(style, '.cv-page'), /font-size:\s*([\d.]+)px/)
      ?? fallback.fontSize),
    headingStyle: headingStyleOf(cssRule(style, 'h2')) ?? fallback.headingStyle,
    sections
  });
}

/* ---------- Xếp lại ngay trên HTML đang có ---------- */

/** Thẻ bọc của một vùng trong HTML dán vào, hoặc null nếu HTML không có vùng ấy. */
/**
 * Thẻ con của `host` đang BỌC cột chính — chỗ phải chèn dải trên vào TRƯỚC.
 *
 * Dải trên thường là con trực tiếp của thẻ trang, còn cột chính nằm sâu hơn
 * trong một thẻ bọc (`.cv-cols`, `<div class="body">`). Cứ appendChild là khối
 * đầu trang rơi xuống tận đáy tờ CV.
 */
function anchorIn(host: Element, main: Element): Node | null {
  if (host === main || !host.contains(main)) {
    return null;
  }
  let node: Element | null = main;
  while (node && node.parentElement !== host) {
    node = node.parentElement;
  }
  return node;
}

/**
 * Xếp lại các mục NGAY TRÊN html đang có, thay vì sinh lại từ cấu hình.
 *
 * Dùng cho HTML không do bộ dựng sinh ra: dán từ chỗ khác, hoặc mẫu viết tay.
 * `buildTemplateHtml` sẽ thay sạch CSS riêng, thẻ bọc và chữ viết tay trong đó
 * — nên với loại HTML này, kéo thả chỉ được phép DI CHUYỂN và XOÁ thẻ mục,
 * không được dựng lại.
 *
 * Luôn xếp từ bản gốc `html` chứ không xếp chồng lên kết quả lần trước: mục ẩn
 * bị xoá hẳn khỏi cây thẻ, xếp chồng thì bật lại không còn gì để bật.
 */
export function rearrangeHtml(html: string, layout: CvLayout): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const page = doc.querySelector('.cv-page') ?? doc.body;
  const plan = zonePlan(page);

  // Nhấc hết thẻ mục ra khỏi cây trước, rồi cắm lại theo đúng thứ tự cấu hình.
  // Mục đang tắt không được cắm lại, tức là bị xoá.
  const nodes = new Map<string, Element>();
  page.querySelectorAll('[data-section-code]').forEach(node => {
    const code = node.getAttribute('data-section-code') ?? '';
    if (code && !nodes.has(code)) {
      nodes.set(code, node);
    }
    node.remove();
  });

  (['top', 'main', 'side'] as LayoutZone[]).forEach(zone => {
    // Vùng không có thẻ bọc thật thì dồn về cột chính: thà xếp sai chỗ còn hơn
    // tự ý đẻ thêm thẻ vào HTML của người ta.
    const host = plan[zone] ?? plan.main;
    const anchor = zone === 'top' ? anchorIn(host, plan.main) : null;

    sectionsOfZone(layout, zone)
      .filter(section => section.enabled)
      .forEach(section => {
        const node = nodes.get(section.code);
        if (!node) {
          return;
        }
        if (anchor) {
          host.insertBefore(node, anchor);
        } else {
          host.appendChild(node);
        }
      });
  });

  // Thẻ bọc rỗng thì bỏ đi: để lại là tờ CV có một dải trắng rộng bằng một cột
  // mà không ai hiểu vì sao. Chỉ bỏ thẻ bọc của vùng, không đụng thẻ khác.
  [plan.side, plan.main].forEach(wrap => {
    if (wrap && wrap !== page && !wrap.childElementCount) {
      const parent = wrap.parentElement;
      wrap.remove();
      if (parent && parent !== page && !parent.childElementCount) {
        parent.remove();
      }
    }
  });

  // Comment cấu hình cũ không còn đúng với cây thẻ nữa. Bỏ đi: lần mở sau sẽ
  // đọc lại từ chính cây thẻ, là thứ duy nhất còn đúng.
  page.childNodes.forEach(node => {
    if (node.nodeType === Node.COMMENT_NODE
      && (node.nodeValue ?? '').startsWith(CONFIG_PREFIX)) {
      node.parentNode?.removeChild(node);
    }
  });

  const root = page === doc.body ? doc.body.innerHTML : (page as Element).outerHTML;
  return root.trim() + '\n';
}
