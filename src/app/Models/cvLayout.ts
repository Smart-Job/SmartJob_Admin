// Cấu hình bố cục CV của BỘ DỰNG TRỰC QUAN.
//
// Đây là thứ admin thật sự sửa trên màn hình; templateHtml gửi lên backend là
// KẾT QUẢ SINH RA từ nó (xem Services/cvTemplateBuilder.ts). Nhờ vậy admin
// không cần biết HTML, và marker data-* luôn đúng vì do app đặt chứ không phải
// người gõ.
//
// Backend chỉ lưu một chuỗi templateHtml, không có cột nào chứa cấu hình này,
// nên cấu hình được nhúng vào một comment trong chính HTML để mở lại sửa được.
// Vì vậy cấu hình CŨ đã nằm sẵn trong các template đã lưu: mọi trường thêm về
// sau đều phải có giá trị mặc định, và normalizeLayout là nơi bù chúng vào.

import {
  AVATAR_FIELD,
  PROFILE_FIELDS,
  SECTION_CODES,
  SECTION_ITEM_FIELDS,
  SECTION_ITEM_PREFIX,
  fieldsOfRepeat
} from './resumeTemplate';

/**
 * Vùng đặt mục trên tờ CV.
 *
 * 'top'  — dải ngang hết bề rộng, nằm trên hai cột (thường là khối họ tên).
 * 'main' — cột nội dung chính.
 * 'side' — cột phụ hẹp.
 *
 * Mẫu một cột chỉ dùng 'main'; dồn về một cột thì 'top' và 'side' nhập vào
 * dòng chảy duy nhất theo đúng thứ tự đang thấy.
 */
export type LayoutZone = 'top' | 'main' | 'side';

/** Kiểu tiêu đề mục. Nhãn nằm trong i18n, khoá tpl.hs.*. */
export type HeadingStyle = 'line' | 'plain' | 'bar' | 'soft';

export interface CvLayoutSection {
  /** Mã mục, khớp SECTION_CODES. */
  code: string;
  /** Mục có hiện trên CV hay không. */
  enabled: boolean;
  /** Tiêu đề in trên CV. Admin tự gõ nên là chữ thường, không phải key i18n. */
  heading: string;
  /** Các trường được chọn, THEO THỨ TỰ hiện ra. */
  fields: string[];
  /**
   * Gộp trường thứ hai lên cùng dòng với trường đầu, căn phải — kiểu
   * "Vị trí ................ 06/2023". Chỉ có nghĩa với mục lặp nhiều trường.
   */
  inline: boolean;
  /** Hiện thành chuỗi thẻ tròn thay vì danh sách. Chỉ dùng khi chọn đúng 1 trường. */
  chips: boolean;
  /** Vùng đang đặt mục. Cấu hình cũ không có trường này, bù thành 'main'. */
  zone: LayoutZone;
}

export interface CvLayout {
  accentColor: string;
  /** 1 hoặc 2 cột. Cấu hình cũ không có, bù thành 1. */
  columns: 1 | 2;
  /** Cột phụ nằm bên nào. */
  sidePosition: 'left' | 'right';
  /** Bề rộng cột phụ, phần trăm. Giữ trong khoảng SIDE_WIDTH_MIN..MAX. */
  sideWidth: number;
  /** Tô nền nhạt cho cột phụ. */
  sideTint: boolean;
  /** Khoá bộ chữ, khớp LAYOUT_FONTS. */
  fontKey: string;
  /** Cỡ chữ gốc, px. Giữ trong khoảng FONT_SIZE_MIN..MAX. */
  fontSize: number;
  headingStyle: HeadingStyle;
  sections: CvLayoutSection[];
}

/** Màu nhấn đặt sẵn. Đầu danh sách là đỏ thương hiệu của trang quản trị. */
export const LAYOUT_ACCENTS: string[] = [
  '#D02020', '#B42318', '#1F2937', '#1D4ED8', '#0F766E', '#7C3AED'
];

export interface LayoutFont {
  key: string;
  /** Tên bộ chữ — KHÔNG dịch, tên phông giống nhau ở mọi ngôn ngữ. */
  label: string;
  /**
   * Chuỗi font-family in vào CV.
   *
   * Chỉ dùng phông có sẵn trong máy, không gọi Google Fonts: tờ CV được dựng
   * trong iframe sandbox, và lúc in thì có thể không có mạng để tải phông —
   * một phông tải về sẽ im lặng rơi về Times New Roman, và mẫu trông khác hẳn
   * bản admin đã duyệt.
   */
  stack: string;
}

export const LAYOUT_FONTS: LayoutFont[] = [
  {key: 'sans', label: 'Segoe UI', stack: '"Segoe UI", Arial, Helvetica, sans-serif'},
  {key: 'grotesk', label: 'Helvetica', stack: 'Helvetica, "Helvetica Neue", Arial, sans-serif'},
  {key: 'serif', label: 'Georgia', stack: 'Georgia, "Times New Roman", Times, serif'},
  {key: 'book', label: 'Palatino', stack: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif'}
];

export const HEADING_STYLES: HeadingStyle[] = ['line', 'plain', 'bar', 'soft'];

export const SIDE_WIDTH_MIN = 26;
export const SIDE_WIDTH_MAX = 44;
export const FONT_SIZE_MIN = 11;
export const FONT_SIZE_MAX = 15;

/** Mục chỉ có một trường cố định, không cho chọn trường. */
export const FIXED_FIELD_SECTIONS: string[] = ['SUMMARY'];

/**
 * Mục nào về cột phụ khi admin bật mẫu hai cột.
 *
 * Chỉ là điểm khởi đầu — bật xong là kéo thả lại được. Chọn những mục ngắn, vì
 * cột phụ hẹp: một mục kinh nghiệm dài bị bóp vào đó sẽ thành cột chữ cao nghều.
 */
const SIDE_STARTERS: string[] = [
  'SKILL', 'LANGUAGE', 'CERTIFICATE', 'INTEREST', 'REFERENCE', 'ADDITIONAL_INFO'
];

/**
 * Các trường dùng được của một mục.
 *
 * PERSONAL lấy từ profile nhưng BỎ summary: summary đã có mục SUMMARY riêng,
 * để ở cả hai chỗ thì CV in ra đoạn giới thiệu hai lần.
 */
export function fieldsOfSection(code: string): string[] {
  if (code === 'PERSONAL') {
    // Ảnh đứng đầu: trong mẫu nó nằm trên cùng, và danh sách trường nên đọc
    // theo đúng thứ tự in ra.
    return [AVATAR_FIELD, ...PROFILE_FIELDS.filter(field => field !== 'summary')];
  }
  if (code === 'SUMMARY') {
    return ['summary'];
  }
  const info = SECTION_CODES.find(item => item.code === code);
  if (!info) {
    return [];
  }
  if (info.source.startsWith(SECTION_ITEM_PREFIX)) {
    return SECTION_ITEM_FIELDS;
  }
  return fieldsOfRepeat(info.source) ?? [];
}

/** Mục này đổ dữ liệu theo dòng (có data-repeat) hay không. */
export function isRepeatSection(code: string): boolean {
  return code !== 'PERSONAL' && code !== 'SUMMARY';
}

/**
 * Bố cục mặc định — bằng đúng mẫu khởi đầu cũ, nhưng giờ sinh ra từ cấu hình
 * nên chỉ có MỘT nguồn sự thật.
 *
 * `heading` lấy qua hàm truyền vào để model không phải biết gì về i18n;
 * component truyền translate.instant('tplSection.' + code).
 */
export function createDefaultLayout(headingFor: (code: string) => string): CvLayout {
  const on = (code: string, fields: string[], extra: Partial<CvLayoutSection> = {}): CvLayoutSection => ({
    code,
    enabled: true,
    heading: headingFor(code),
    fields,
    inline: true,
    chips: false,
    zone: 'main',
    ...extra
  });

  return {
    accentColor: LAYOUT_ACCENTS[0],
    columns: 1,
    sidePosition: 'left',
    sideWidth: 32,
    sideTint: true,
    fontKey: LAYOUT_FONTS[0].key,
    fontSize: 13,
    headingStyle: 'line',
    sections: [
      on('PERSONAL', ['fullName', 'headline', 'email', 'phone', 'locationText'], {zone: 'top'}),
      on('SUMMARY', ['summary']),
      on('EXPERIENCE', ['position', 'startDate', 'companyName', 'description']),
      on('EDUCATION', ['schoolName', 'endDate', 'major']),
      on('SKILL', ['name'], {chips: true, zone: 'side'}),
      on('PROJECT', ['name', 'role', 'description']),
      on('ACTIVITY', ['title', 'startDate', 'subtitle']),

      // Các mục còn lại có sẵn trong danh sách nhưng tắt, để admin chỉ cần kéo
      // ra là dùng được chứ không phải tự nghĩ ra mã mục.
      ...['CERTIFICATE', 'LANGUAGE', 'AWARD', 'INTEREST', 'REFERENCE', 'ADDITIONAL_INFO']
        .map(code => ({
          code,
          enabled: false,
          heading: headingFor(code),
          fields: defaultFieldsOf(code),
          inline: true,
          chips: false,
          zone: (SIDE_STARTERS.includes(code) ? 'side' : 'main') as LayoutZone
        }))
    ]
  };
}

/** Vài trường đầu của mục, dùng khi admin bật một mục đang tắt. */
export function defaultFieldsOf(code: string): string[] {
  const all = fieldsOfSection(code);
  if (code === 'SKILL' || code === 'SUMMARY') {
    return all;
  }
  // Bỏ các trường kiểu cờ/thang điểm khỏi mặc định: chúng ít khi in ra CV.
  return all.filter(field => field !== 'current' && field !== 'gpaScale').slice(0, 3);
}

/* ---------- Bù trường cho cấu hình cũ ---------- */

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(num)));
}

/**
 * Bù mọi trường thiếu của một cấu hình đọc ra từ template đã lưu.
 *
 * Cấu hình nằm trong HTML nên nó có thể là bản do phiên bản cũ của bộ dựng
 * sinh ra — thiếu zone, columns, fontKey... Thiếu một trường mà cứ dựng thì CV
 * in ra đúng chữ "undefined" ngay trong CSS. Hàm này chạy TRƯỚC khi cấu hình
 * chạm tới màn hình.
 */
export function normalizeLayout(raw: CvLayout): CvLayout {
  const fontKey = LAYOUT_FONTS.some(font => font.key === raw.fontKey)
    ? raw.fontKey
    : LAYOUT_FONTS[0].key;

  return {
    accentColor: raw.accentColor,
    columns: raw.columns === 2 ? 2 : 1,
    sidePosition: raw.sidePosition === 'right' ? 'right' : 'left',
    sideWidth: clamp(raw.sideWidth, SIDE_WIDTH_MIN, SIDE_WIDTH_MAX, 32),
    sideTint: raw.sideTint !== false,
    fontKey: fontKey,
    fontSize: clamp(raw.fontSize, FONT_SIZE_MIN, FONT_SIZE_MAX, 13),
    headingStyle: HEADING_STYLES.includes(raw.headingStyle) ? raw.headingStyle : 'line',
    sections: (raw.sections ?? []).map(section => ({
      code: section.code,
      enabled: section.enabled,
      heading: section.heading,
      fields: section.fields ?? [],
      inline: section.inline !== false,
      chips: section.chips === true,
      zone: section.zone === 'top' || section.zone === 'side' ? section.zone : 'main'
    }))
  };
}

/* ---------- Đổi số cột ---------- */

/**
 * Chuyển bố cục sang số cột khác, sửa thẳng trên đối tượng truyền vào.
 *
 * Về một cột: mọi mục dồn vào 'main' nhưng PHẢI giữ đúng thứ tự đang thấy trên
 * tờ CV (trên → cột phụ → cột chính), nếu không bấm "1 cột" là bố cục nhảy
 * lung tung.
 *
 * Lên hai cột: chỉ gợi ý khi chưa chia — nếu cấu hình đã có mục nằm ở 'top'
 * hoặc 'side' thì giữ nguyên cách chia đó.
 */
export function setColumns(layout: CvLayout, columns: 1 | 2): void {
  if (columns === 1) {
    layout.sections = sortedForOneColumn(layout);
    layout.sections.forEach(section => section.zone = 'main');
    layout.columns = 1;
    return;
  }

  layout.columns = 2;
  if (layout.sections.some(section => section.zone !== 'main')) {
    return;
  }
  layout.sections.forEach(section => {
    if (section.code === 'PERSONAL') {
      section.zone = 'top';
    } else if (SIDE_STARTERS.includes(section.code)) {
      section.zone = 'side';
    }
  });
}

/** Thứ tự đọc của tờ CV hai cột, dùng khi dồn về một cột. */
function sortedForOneColumn(layout: CvLayout): CvLayoutSection[] {
  const rank: {[zone: string]: number} = {top: 0, side: 1, main: 2};
  // Cột phụ bên phải thì mắt đọc cột chính trước.
  if (layout.sidePosition === 'right') {
    rank['side'] = 2;
    rank['main'] = 1;
  }
  // sort của JS ổn định từ ES2019, nên thứ tự trong cùng một vùng giữ nguyên.
  return [...layout.sections].sort((a, b) => rank[a.zone] - rank[b.zone]);
}

/** Các mục của một vùng, theo đúng thứ tự trong cấu hình. */
export function sectionsOfZone(layout: CvLayout, zone: LayoutZone): CvLayoutSection[] {
  if (layout.columns === 1) {
    return zone === 'main' ? layout.sections : [];
  }
  return layout.sections.filter(section => section.zone === zone);
}

/* ---------- Bốn danh sách của màn hình ---------- */

/**
 * Bốn danh sách kéo thả của màn hình.
 *
 * `off` là kho mục đang tắt: kéo một thẻ từ kho vào một vùng là bật mục đó, kéo
 * ngược lại là tắt. Nhờ vậy việc "chọn thành phần" và việc "sắp xếp" là cùng
 * một động tác, không còn hai giao diện riêng.
 */
export interface ZoneLists {
  top: CvLayoutSection[];
  main: CvLayoutSection[];
  side: CvLayoutSection[];
  off: CvLayoutSection[];
}

/** Tách cấu hình thành bốn danh sách để gắn vào các vùng kéo thả. */
export function splitLists(layout: CvLayout): ZoneLists {
  const on = layout.sections.filter(section => section.enabled);
  const off = layout.sections.filter(section => !section.enabled);

  if (layout.columns === 1) {
    return {top: [], main: on, side: [], off: off};
  }
  return {
    top: on.filter(section => section.zone === 'top'),
    main: on.filter(section => section.zone === 'main'),
    side: on.filter(section => section.zone === 'side'),
    off: off
  };
}

/**
 * Gộp bốn danh sách trở lại thành cấu hình, SỬA THẲNG trên layout.
 *
 * Vị trí trong mảng quyết định thứ tự in ra, nên thứ tự gộp phải đúng thứ tự
 * đọc của tờ CV: dải trên trước, rồi hai cột theo bên của cột phụ. Mục đang tắt
 * dồn hết về cuối — chúng không in ra nên chỗ đứng của chúng không ảnh hưởng gì.
 */
export function joinLists(layout: CvLayout, lists: ZoneLists): void {
  lists.top.forEach(section => {
    section.enabled = true;
    section.zone = 'top';
  });
  lists.main.forEach(section => {
    section.enabled = true;
    section.zone = 'main';
  });
  lists.side.forEach(section => {
    section.enabled = true;
    section.zone = 'side';
  });
  lists.off.forEach(section => section.enabled = false);

  const shown = layout.sidePosition === 'left'
    ? [...lists.top, ...lists.side, ...lists.main]
    : [...lists.top, ...lists.main, ...lists.side];

  layout.sections = [...shown, ...lists.off];
}
