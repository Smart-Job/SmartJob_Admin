// Đổ dữ liệu CV vào templateHtml và kiểm tra template.
//
// Backend không render gì cả — nó chỉ lưu chuỗi HTML. Toàn bộ việc hiểu
// data-repeat / data-field là của FE, nên engine nằm ở đây, tách khỏi component
// để màn khác (sửa template, xem trước CV của ứng viên) dùng lại được.

import {
  PROFILE_FIELDS,
  SECTION_CODES,
  SECTION_ITEM_CODES,
  SECTION_ITEM_PREFIX,
  allRepeatExpressions,
  fieldsOfRepeat
} from '../Models/resumeTemplate';

export interface RenderOptions {
  /** Chữ thay cho current = true, ví dụ "Hiện tại". */
  presentLabel: string;
}

export interface RenderResult {
  /** Tài liệu đầy đủ để đổ vào iframe xem trước. */
  html: string;
  /** Mã mục không có chữ nào sau khi đổ dữ liệu — thường là do thiếu data-field. */
  emptySections: string[];
}

export interface TemplateIssue {
  level: 'error' | 'warn';
  /** Khoá dịch, component tự gọi translate. */
  key: string;
  /** Giá trị sai, chèn vào câu dịch. */
  detail: string;
}

// Thẻ bị gỡ khỏi template trước khi xem trước. Khung xem trước là iframe có
// sandbox nên script đã không chạy được, nhưng gỡ luôn cho sạch: template là
// HTML do người khác gõ vào, không nên tin.
const STRIP_TAGS = 'script,iframe,object,embed,link,meta,base,form';

function sanitize(scope: ParentNode): void {
  scope.querySelectorAll(STRIP_TAGS).forEach(node => node.remove());

  scope.querySelectorAll('*').forEach(node => {
    Array.from(node.attributes).forEach(attr => {
      const name = attr.name.toLowerCase();
      const isUrl = name === 'href' || name === 'src' || name === 'xlink:href';
      if (name.startsWith('on') || (isUrl && /^\s*javascript:/i.test(attr.value))) {
        node.removeAttribute(attr.name);
      }
    });
  });
}

/** Đi theo đường dẫn kiểu "profile.fullName". Trả undefined nếu hụt. */
function valueAt(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>(
    (current, key) => (current === null || current === undefined
      ? undefined
      : (current as Record<string, unknown>)[key]),
    source);
}

/** Lấy mảng cho một biểu thức data-repeat. */
function rowsOf(data: unknown, expression: string): unknown[] {
  if (expression.startsWith(SECTION_ITEM_PREFIX)) {
    const code = expression.slice(SECTION_ITEM_PREFIX.length);
    const sectionItems = (data as {sectionItems?: unknown} | null | undefined)?.sectionItems;
    const groups: unknown[] = Array.isArray(sectionItems) ? sectionItems : [];
    const group = groups.find(item => (item as {sectionCode?: unknown} | null)?.sectionCode === code) as
      {items?: unknown} | undefined;
    return Array.isArray(group?.items) ? group.items : [];
  }
  const value = valueAt(data, expression);
  return Array.isArray(value) ? value : [];
}

/**
 * Ghi giá trị vào một thẻ. Gỡ luôn data-field sau khi ghi, để lượt đổ dữ liệu
 * ngoài cùng không quét lại các thẻ đã đổ bên trong dòng lặp và xoá trắng chúng.
 */
function writeField(node: HTMLElement, value: unknown, options: RenderOptions): void {
  node.removeAttribute('data-field');

  if (typeof value === 'boolean') {
    node.textContent = value ? options.presentLabel : '';
    return;
  }
  if (value === null || value === undefined || value === '') {
    node.textContent = '';
    return;
  }

  const text = String(value);
  // description và summary chứa HTML (<p>...</p>) nên phải đổ bằng innerHTML,
  // còn chữ thường thì dùng textContent cho an toàn.
  if (/<[a-z][\s\S]*>/i.test(text)) {
    node.innerHTML = text;
    sanitize(node);
  } else {
    node.textContent = text;
  }
}

/** Đổ mọi data-field trong một phạm vi, kể cả chính thẻ gốc của phạm vi đó. */
function fillFields(scope: HTMLElement, row: unknown, options: RenderOptions): void {
  if (scope.hasAttribute('data-field')) {
    writeField(scope, valueAt(row, scope.getAttribute('data-field') ?? ''), options);
  }
  scope.querySelectorAll<HTMLElement>('[data-field]').forEach(node => {
    writeField(node, valueAt(row, node.getAttribute('data-field') ?? ''), options);
  });
}

// CSS nền của khung xem trước. Chỉ dựng khổ A4 và xoá lề mặc định; mọi thứ về
// hình thức để template tự lo, nếu không admin sẽ không biết mẫu của mình
// thật ra trông thế nào.
const BASE_CSS = `*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
body{width:794px;min-height:1123px}
img{max-width:100%}
[data-empty="1"]{outline:1px dashed #E4A0A0;outline-offset:3px}`;

/**
 * Đổ dữ liệu vào template. Lưu ý: KHÔNG hỗ trợ data-repeat lồng trong
 * data-repeat — danh sách thẻ lặp được chụp một lần trước khi nhân dòng, nên
 * thẻ lặp nằm bên trong một dòng đã nhân sẽ không được xử lý.
 */
export function renderTemplate(templateHtml: string, data: unknown, options: RenderOptions): RenderResult {
  const doc = new DOMParser().parseFromString(templateHtml, 'text/html');
  sanitize(doc.body);

  Array.from(doc.body.querySelectorAll<HTMLElement>('[data-repeat]')).forEach(node => {
    const parent = node.parentNode;
    if (!parent) {
      return;
    }
    const rows = rowsOf(data, node.getAttribute('data-repeat') ?? '');

    rows.forEach(row => {
      const clone = node.cloneNode(true) as HTMLElement;
      clone.removeAttribute('data-repeat');
      fillFields(clone, row, options);
      parent.insertBefore(clone, node);
    });

    node.remove();
  });

  // Lượt ngoài cùng: các data-field còn lại đọc từ gốc dữ liệu (profile.*).
  fillFields(doc.body, data, options);

  const emptySections: string[] = [];
  doc.body.querySelectorAll<HTMLElement>('[data-section-code]').forEach(node => {
    if (!node.textContent?.trim()) {
      node.setAttribute('data-empty', '1');
      emptySections.push(node.getAttribute('data-section-code') ?? '');
    }
  });

  return {
    html: `<!doctype html><html><head><meta charset="utf-8">`
      + `<style>${BASE_CSS}</style></head><body>${doc.body.innerHTML}</body></html>`,
    emptySections
  };
}

/**
 * Soát template trước khi lưu. Backend nhận mọi chuỗi, nên đây là nơi duy nhất
 * bắt được lỗi chính tả trong marker — mà lỗi đó thì im lặng: template lưu
 * thành công nhưng render ra ô trống.
 */
export function checkTemplate(templateHtml: string): TemplateIssue[] {
  const issues: TemplateIssue[] = [];
  const doc = new DOMParser().parseFromString(templateHtml, 'text/html');
  const root = doc.body.firstElementChild;

  if (!root) {
    issues.push({level: 'error', key: 'tpl.issueEmpty', detail: ''});
    return issues;
  }
  if (!root.hasAttribute('data-cv-format')) {
    issues.push({level: 'warn', key: 'tpl.issueNoRoot', detail: ''});
  }

  const knownSections = SECTION_CODES.map(item => item.code);
  const seen = new Set<string>();

  doc.body.querySelectorAll('[data-section-code]').forEach(node => {
    const code = node.getAttribute('data-section-code') ?? '';
    if (!knownSections.includes(code)) {
      issues.push({level: 'warn', key: 'tpl.issueBadSection', detail: code});
    } else if (seen.has(code)) {
      issues.push({level: 'warn', key: 'tpl.issueDupSection', detail: code});
    }
    seen.add(code);
  });

  const knownRepeats = allRepeatExpressions();

  doc.body.querySelectorAll('[data-repeat]').forEach(node => {
    const expression = node.getAttribute('data-repeat') ?? '';
    if (!knownRepeats.includes(expression)) {
      issues.push({level: 'warn', key: 'tpl.issueBadRepeat', detail: expression});
    }
  });

  doc.body.querySelectorAll('[data-field]').forEach(node => {
    const path = node.getAttribute('data-field') ?? '';
    // Thẻ vừa lặp vừa là trường thì trường thuộc về chính dòng lặp đó.
    const owner = node.hasAttribute('data-repeat') ? node : node.closest('[data-repeat]');

    if (owner) {
      const expression = owner.getAttribute('data-repeat') ?? '';
      const fields = fieldsOfRepeat(expression);
      // Repeat lạ thì đã báo ở trên rồi, không báo thêm về trường của nó.
      if (fields && !fields.includes(path)) {
        issues.push({level: 'warn', key: 'tpl.issueBadRowField', detail: path});
      }
      return;
    }

    if (!path.startsWith('profile.')) {
      issues.push({level: 'warn', key: 'tpl.issueFieldNeedsProfile', detail: path});
      return;
    }
    if (!PROFILE_FIELDS.includes(path.slice('profile.'.length))) {
      issues.push({level: 'warn', key: 'tpl.issueBadProfileField', detail: path});
    }
  });

  return issues;
}

/** Mã mục cố định đi qua sectionItems, dùng cho bảng tra trên màn hình. */
export function isSectionItemCode(code: string): boolean {
  return SECTION_ITEM_CODES.includes(code);
}
