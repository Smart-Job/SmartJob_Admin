// Cấu hình bố cục CV của BỘ DỰNG TRỰC QUAN.
//
// Đây là thứ admin thật sự sửa trên màn hình; templateHtml gửi lên backend là
// KẾT QUẢ SINH RA từ nó (xem Services/cvTemplateBuilder.ts). Nhờ vậy admin
// không cần biết HTML, và marker data-* luôn đúng vì do app đặt chứ không phải
// người gõ.
//
// Backend chỉ lưu một chuỗi templateHtml, không có cột nào chứa cấu hình này,
// nên cấu hình được nhúng vào một comment trong chính HTML để mở lại sửa được.

import {
  PROFILE_FIELDS,
  SECTION_CODES,
  SECTION_ITEM_FIELDS,
  SECTION_ITEM_PREFIX,
  fieldsOfRepeat
} from './resumeTemplate';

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
}

export interface CvLayout {
  accentColor: string;
  sections: CvLayoutSection[];
}

/** Màu nhấn đặt sẵn. Đầu danh sách là đỏ thương hiệu của trang quản trị. */
export const LAYOUT_ACCENTS: string[] = [
  '#D02020', '#B42318', '#1F2937', '#1D4ED8', '#0F766E', '#7C3AED'
];

/** Mục chỉ có một trường cố định, không cho chọn trường. */
export const FIXED_FIELD_SECTIONS: string[] = ['SUMMARY'];

/**
 * Các trường dùng được của một mục.
 *
 * PERSONAL lấy từ profile nhưng BỎ summary: summary đã có mục SUMMARY riêng,
 * để ở cả hai chỗ thì CV in ra đoạn giới thiệu hai lần.
 */
export function fieldsOfSection(code: string): string[] {
  if (code === 'PERSONAL') {
    return PROFILE_FIELDS.filter(field => field !== 'summary');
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
    ...extra
  });

  return {
    accentColor: LAYOUT_ACCENTS[0],
    sections: [
      on('PERSONAL', ['fullName', 'headline', 'email', 'phone', 'locationText']),
      on('SUMMARY', ['summary']),
      on('EXPERIENCE', ['position', 'startDate', 'companyName', 'description']),
      on('EDUCATION', ['schoolName', 'endDate', 'major']),
      on('SKILL', ['name'], {chips: true}),
      on('PROJECT', ['name', 'role', 'description']),
      on('ACTIVITY', ['title', 'startDate', 'subtitle']),

      // Các mục còn lại có sẵn trong danh sách nhưng tắt, để admin chỉ cần
      // tích vào là dùng được chứ không phải tự nghĩ ra mã mục.
      ...['CERTIFICATE', 'LANGUAGE', 'AWARD', 'INTEREST', 'REFERENCE', 'ADDITIONAL_INFO']
        .map(code => ({
          code,
          enabled: false,
          heading: headingFor(code),
          fields: defaultFieldsOf(code),
          inline: true,
          chips: false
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
