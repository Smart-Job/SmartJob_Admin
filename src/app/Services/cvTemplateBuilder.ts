// Sinh templateHtml từ cấu hình bố cục, và đọc ngược cấu hình ra khỏi HTML.
//
// Backend không có cột nào để chứa cấu hình của bộ dựng, nên cấu hình được
// nhúng vào một comment ở đầu template. Mở lại là đọc nguyên vẹn, không phải
// suy ngược từ marker.

import {CvLayout, CvLayoutSection, isRepeatSection} from '../Models/cvLayout';
import {SECTION_CODES, SECTION_ITEM_PREFIX} from '../Models/resumeTemplate';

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
    return isLayout(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Soát hình dạng tối thiểu: cấu hình nằm trong HTML nên có thể bị sửa tay. */
function isLayout(value: any): value is CvLayout {
  if (!value || typeof value.accentColor !== 'string' || !Array.isArray(value.sections)) {
    return false;
  }
  const known = SECTION_CODES.map(item => item.code);
  return value.sections.every((section: any) =>
    section
    && known.includes(section.code)
    && typeof section.heading === 'string'
    && typeof section.enabled === 'boolean'
    && Array.isArray(section.fields)
    && section.fields.every((field: any) => typeof field === 'string'));
}

/**
 * Đọc cấu hình bộ dựng ra khỏi templateHtml. Trả null nếu HTML không phải do
 * bộ dựng sinh ra (template viết tay) — lúc đó màn hình ở lại chế độ HTML.
 */
export function readLayoutFromHtml(templateHtml: string): CvLayout | null {
  const match = new RegExp('<!--' + CONFIG_PREFIX + '([A-Za-z0-9+/=]+)-->').exec(templateHtml);
  return match ? decodeConfig(match[1]) : null;
}

/* ---------- Sinh HTML ---------- */

function styleBlock(accent: string): string {
  return `  <style>
    .cv-page { padding: 46px 52px; font-family: "Segoe UI", Arial, sans-serif;
               font-size: 13px; line-height: 1.55; color: #1A1F16; }
    .cv-page h1 { margin: 0 0 3px; font-size: 25px; letter-spacing: -.02em; }
    .cv-page .headline { margin: 0 0 10px; font-size: 14px; color: ${accent}; }
    .cv-page .contact { margin: 0; padding: 0; list-style: none;
                        font-size: 12px; color: #6B7280; }
    .cv-page .contact li { display: inline; }
    .cv-page .contact li:not(:last-child)::after { content: " \\00b7 "; }
    .cv-page section { margin-top: 22px; }
    .cv-page h2 { margin: 0 0 9px; padding-bottom: 5px; font-size: 12px;
                  letter-spacing: .08em; text-transform: uppercase; color: ${accent};
                  border-bottom: 1px solid #E5E7EB; }
    .cv-page article { margin-bottom: 13px; break-inside: avoid; }
    .cv-page .row { display: flex; justify-content: space-between; gap: 12px; }
    .cv-page .row strong { font-size: 13.5px; }
    .cv-page .when { flex: none; font-size: 12px; color: #6B7280; }
    .cv-page .sub { margin: 1px 0 4px; font-size: 12.5px; color: #6B7280; }
    .cv-page p { margin: 0; }
    .cv-page .tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .cv-page .tags span { padding: 3px 10px; font-size: 12px;
                          background: #F3F4F6; border-radius: 999px; }
  </style>`;
}

/** Một dòng nội dung bên trong vùng lặp. */
function fieldLine(field: string, indent: string): string {
  const cls = RICH_FIELDS.includes(field) ? '' : ' class="sub"';
  return `${indent}<div${cls} data-field="${field}"></div>`;
}

function personalSection(section: CvLayoutSection): string {
  const lines = [`  <header data-section-code="PERSONAL">`];

  if (section.fields.includes('fullName')) {
    lines.push(`    <h1 data-field="profile.fullName"></h1>`);
  }
  if (section.fields.includes('headline')) {
    lines.push(`    <p class="headline" data-field="profile.headline"></p>`);
  }

  // Mọi trường còn lại thành một dòng liên hệ, ngăn nhau bằng dấu giữa.
  const contact = section.fields.filter(field => field !== 'fullName' && field !== 'headline');
  if (contact.length) {
    lines.push(`    <ul class="contact">`);
    contact.forEach(field => lines.push(`      <li data-field="profile.${field}"></li>`));
    lines.push(`    </ul>`);
  }

  lines.push(`  </header>`);
  return lines.join('\n');
}

function summarySection(section: CvLayoutSection): string {
  return [
    `  <section data-section-code="SUMMARY">`,
    `    <h2>${escapeHtml(section.heading)}</h2>`,
    `    <div data-field="profile.summary"></div>`,
    `  </section>`
  ].join('\n');
}

function repeatSection(section: CvLayoutSection, expression: string): string {
  const lines = [
    `  <section data-section-code="${section.code}">`,
    `    <h2>${escapeHtml(section.heading)}</h2>`
  ];

  // Một trường + bật chips: chuỗi thẻ tròn. Thẻ vừa lặp vừa là trường — engine
  // render xử lý được trường hợp này.
  if (section.chips && section.fields.length === 1) {
    lines.push(`    <div class="tags">`);
    lines.push(`      <span data-repeat="${expression}" data-field="${section.fields[0]}"></span>`);
    lines.push(`    </div>`);
    lines.push(`  </section>`);
    return lines.join('\n');
  }

  lines.push(`    <article data-repeat="${expression}">`);

  const [first, second, ...rest] = section.fields;

  if (first) {
    lines.push(`      <div class="row">`);
    lines.push(`        <strong data-field="${first}"></strong>`);
    if (section.inline && second) {
      lines.push(`        <span class="when" data-field="${second}"></span>`);
    }
    lines.push(`      </div>`);
  }
  if (second && !section.inline) {
    lines.push(fieldLine(second, '      '));
  }
  rest.forEach(field => lines.push(fieldLine(field, '      ')));

  lines.push(`    </article>`);
  lines.push(`  </section>`);
  return lines.join('\n');
}

/** Biểu thức data-repeat của một mã mục. */
function repeatExpression(code: string): string {
  const info = SECTION_CODES.find(item => item.code === code);
  return info ? info.source : code.toLowerCase();
}

function renderSection(section: CvLayoutSection): string {
  if (section.code === 'PERSONAL') {
    return personalSection(section);
  }
  if (section.code === 'SUMMARY') {
    return summarySection(section);
  }
  return repeatSection(section, repeatExpression(section.code));
}

/**
 * Sinh templateHtml từ cấu hình. Đây là chuỗi gửi lên backend, nên nó phải tự
 * đứng được: có root marker, có style, và cấu hình nhúng kèm để mở lại sửa.
 */
export function buildTemplateHtml(layout: CvLayout): string {
  const sections = layout.sections
    .filter(section => section.enabled && (section.fields.length > 0 || !isRepeatSection(section.code)))
    .map(renderSection);

  return [
    `<div class="cv-page" data-cv-format="1">`,
    `  <!--${CONFIG_PREFIX}${encodeConfig(layout)}-->`,
    styleBlock(layout.accentColor),
    ...sections,
    `</div>`,
    ''
  ].join('\n');
}
