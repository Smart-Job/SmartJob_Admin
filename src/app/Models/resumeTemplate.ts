// Model template CV + BỘ TỪ VỰNG của templateHtml.
//
// Quan trọng: backend lưu templateHtml nguyên chuỗi và KHÔNG kiểm tra root,
// marker hay mã mục nào (tài liệu "Admin - Resume Templates"). Toàn bộ quy ước
// data-cv-format / data-section-code / data-repeat / data-field dưới đây là của
// FE: admin viết HTML theo chúng, và chính FE là nơi đổ dữ liệu CV vào.
//
// Vì vậy danh sách ở file này phải khớp từng chữ với body của
// PUT /resumes/{id} — lệch một chữ thì template lưu vẫn thành công nhưng
// render ra ô trống, và không có lỗi nào báo.

export interface ResumeTemplateCreate {
  code: string;
  name: string;
  nameEn: string;
  description: string;
  /** Swagger xác nhận Create NHẬN trường này, khác với tài liệu Bruno cũ. */
  descriptionEn: string;
  active: boolean;
  templateHtml: string;
}

/**
 * Một dòng trong kết quả search.
 *
 * KHÔNG có templateHtml — Swagger xác nhận search chỉ trả metadata cộng
 * thumbnailUrl. Đó là lý do ô xem trước trên màn danh sách dùng ảnh thumbnail
 * chứ không render HTML.
 */
export interface ResumeTemplateSummary {
  id: number;
  code: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  active: boolean;
  revisionId: number;
  revisionNo: number;
  thumbnailFileId: number | null;
  thumbnailUrl: string | null;
  createdAt: string;
}

/**
 * Template đầy đủ — trả về từ GET /{id}, POST tạo mới và PUT cập nhật.
 *
 * `version` là số cho khoá lạc quan: gửi lại nó trong `expectedVersion` khi
 * cập nhật. Thiếu nó thì hai người sửa cùng lúc sẽ ghi đè nhau mà không ai biết.
 */
export interface ResumeTemplateDetail extends ResumeTemplateSummary {
  templateHtml: string;
  version: number;
}

/** Ràng buộc của backend: [a-z][a-z0-9_-]{1,49} — tức 2 đến 50 ký tự. */
export const TEMPLATE_CODE_PATTERN = /^[a-z][a-z0-9_-]{1,49}$/;

/**
 * Body của PUT admin/resume-templates/{id} — cập nhật TOÀN BỘ trong một lần.
 *
 * Màn sửa lấy dữ liệu từ GET /{id} nên luôn có templateHtml thật trong tay;
 * không còn chuyện phải bỏ trường này ra để tránh xoá trắng bố cục.
 *
 * thumbnailFileId CỐ Ý không có ở đây: FE chưa quản lý ảnh thumbnail, gửi null
 * trong một PUT toàn phần sẽ xoá mất ảnh admin đã đặt bằng đường khác.
 */
export interface ResumeTemplateUpdate {
  /** Lấy từ `version` của GET /{id}. Backend dùng để chặn ghi đè chéo. */
  expectedVersion: number;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  active: boolean;
  templateHtml: string;
}

/** Body của POST admin/resume-templates/search. active = null là lấy mọi trạng thái. */
export interface ResumeTemplateSearch {
  keyword: string;
  active: boolean | null;
  page: number;
  size: number;
  /** Khoảng ngày tạo mẫu: From bao gồm, To LOẠI TRỪ, ISO có múi giờ. undefined thì JSON bỏ hẳn trường. */
  createdFrom?: string;
  createdTo?: string;
}

/** Trang bắt đầu từ 0; size backend nhận 1..100. */
export const TEMPLATE_PAGE_SIZE = 20;

/* ---------- Mã mục (data-section-code) ---------- */

export interface SectionCodeInfo {
  code: string;
  /** Nguồn dữ liệu mà mục này ánh xạ tới, theo ghi chú ghép FE của API. */
  source: string;
}

export const SECTION_CODES: SectionCodeInfo[] = [
  {code: 'PERSONAL', source: 'profile'},
  {code: 'SUMMARY', source: 'profile.summary'},
  {code: 'EXPERIENCE', source: 'experiences'},
  {code: 'EDUCATION', source: 'educations'},
  {code: 'SKILL', source: 'skills'},
  {code: 'PROJECT', source: 'projects'},
  {code: 'CERTIFICATE', source: 'certificates'},
  {code: 'LANGUAGE', source: 'languages'},
  {code: 'ACTIVITY', source: 'sectionItems.ACTIVITY'},
  {code: 'AWARD', source: 'sectionItems.AWARD'},
  {code: 'INTEREST', source: 'sectionItems.INTEREST'},
  {code: 'REFERENCE', source: 'sectionItems.REFERENCE'},
  {code: 'ADDITIONAL_INFO', source: 'sectionItems.ADDITIONAL_INFO'}
];

/* ---------- Trường dùng được (data-field) ---------- */

// avatarFileId không có trong danh sách: nó là ID file, không phải chữ để in ra.
// Muốn hiện ảnh thì cần một quy ước riêng (data-image chẳng hạn), chưa có.
export const PROFILE_FIELDS: string[] = [
  'fullName', 'headline', 'email', 'phone', 'dateOfBirth',
  'genderText', 'locationText', 'addressDetail', 'summary'
];

/**
 * Ảnh đại diện trong mục cá nhân.
 *
 * Tách khỏi PROFILE_FIELDS vì nó KHÔNG phải một dòng chữ: bộ sinh phải đổ nó
 * thành thẻ <img>, không phải <li>. Dấu trong mẫu là `avatarUrl` chứ không
 * phải `profile.avatarFileId` — ứng viên lưu mã tệp, còn địa chỉ ảnh do
 * backend dựng và truyền thẳng cho bộ kết xuất.
 */
export const AVATAR_FIELD = 'avatarUrl';

/** Nguồn cho data-repeat, kèm các trường dùng được bên trong nó. */
export interface RepeatSource {
  expression: string;
  fields: string[];
}

export const REPEAT_SOURCES: RepeatSource[] = [
  {expression: 'links', fields: ['label', 'url']},
  {
    expression: 'experiences',
    fields: ['companyName', 'position', 'startDate', 'endDate', 'current', 'description']
  },
  {
    expression: 'educations',
    fields: ['schoolName', 'major', 'degreeName', 'gpa', 'gpaScale',
      'startDate', 'endDate', 'current', 'description']
  },
  {expression: 'skills', fields: ['name']},
  {
    expression: 'projects',
    fields: ['name', 'role', 'url', 'startDate', 'endDate', 'current', 'description']
  },
  {
    expression: 'certificates',
    fields: ['name', 'issuer', 'issuedDate', 'expiredDate', 'url']
  },
  {
    expression: 'languages',
    fields: ['languageName', 'proficiencyText', 'certificateName', 'score']
  }
];

/** 5 mã mục cố định đi qua sectionItems. */
export const SECTION_ITEM_CODES: string[] = [
  'ACTIVITY', 'AWARD', 'INTEREST', 'REFERENCE', 'ADDITIONAL_INFO'
];

export const SECTION_ITEM_FIELDS: string[] = [
  'title', 'subtitle', 'startDate', 'endDate', 'url', 'description'
];

export const SECTION_ITEM_PREFIX = 'sectionItems.';

/** Mọi biểu thức data-repeat hợp lệ, dùng cho bảng tra và phần kiểm tra. */
export function allRepeatExpressions(): string[] {
  return REPEAT_SOURCES.map(source => source.expression)
    .concat(SECTION_ITEM_CODES.map(code => SECTION_ITEM_PREFIX + code));
}

/** Trả về danh sách trường dùng được của một biểu thức repeat, null nếu lạ. */
export function fieldsOfRepeat(expression: string): string[] | null {
  if (expression.startsWith(SECTION_ITEM_PREFIX)) {
    const code = expression.slice(SECTION_ITEM_PREFIX.length);
    return SECTION_ITEM_CODES.includes(code) ? SECTION_ITEM_FIELDS : null;
  }
  const source = REPEAT_SOURCES.find(item => item.expression === expression);
  return source ? source.fields : null;
}

/* ---------- Dữ liệu mẫu để xem trước ---------- */

// Đúng shape body của PUT /resumes/{id}. Giữ nguyên tên trường, đừng rút gọn:
// khung xem trước chỉ đáng tin khi nó đọc cùng một hình dạng dữ liệu với CV thật.
export function createSampleResume(): any {
  return {
    profile: {
      fullName: 'Nguyễn Văn A',
      headline: 'Backend Developer',
      email: 'nguyenvana@example.com',
      phone: '+84901234567',
      dateOfBirth: '1998-05-10',
      genderText: 'Nam',
      locationText: 'TP. Hồ Chí Minh',
      addressDetail: 'Quận 1',
      summary: '<p>3 năm phát triển Java API cho hệ thống tuyển dụng. '
        + 'Quen làm việc theo Scrum, chú trọng chất lượng và hiệu năng truy vấn.</p>'
    },
    links: [
      {label: 'GitHub', url: 'https://github.com/example'},
      {label: 'LinkedIn', url: 'https://linkedin.com/in/example'}
    ],
    experiences: [
      {
        companyName: 'Công ty A',
        position: 'Backend Developer',
        startDate: '2023-06',
        endDate: null,
        current: true,
        description: '<p>Phát triển API tuyển dụng, tối ưu truy vấn danh sách tin.</p>'
      },
      {
        companyName: 'Công ty B',
        position: 'Java Developer (Junior)',
        startDate: '2021-09',
        endDate: '2023-05',
        current: false,
        description: '<p>Xây dựng dịch vụ gửi thông báo và báo cáo nội bộ.</p>'
      }
    ],
    educations: [
      {
        schoolName: 'Đại học A',
        major: 'Công nghệ thông tin',
        degreeName: 'Cử nhân',
        gpa: 3.5,
        gpaScale: 4,
        startDate: '2018-09',
        endDate: '2022-06',
        current: false,
        description: null
      }
    ],
    skills: [
      {name: 'Java'}, {name: 'Spring Boot'}, {name: 'PostgreSQL'},
      {name: 'Docker'}, {name: 'Redis'}
    ],
    projects: [
      {
        name: 'Smart Job',
        role: 'Backend Developer',
        url: 'https://example.com/smart-job',
        startDate: '2024-01',
        endDate: null,
        current: true,
        description: '<p>API quản lý tuyển dụng, gợi ý việc làm theo hồ sơ.</p>'
      }
    ],
    certificates: [
      {
        name: 'AWS Cloud Practitioner',
        issuer: 'AWS',
        issuedDate: '2024-05',
        expiredDate: null,
        url: 'https://example.com/certificate'
      }
    ],
    languages: [
      {languageName: 'English', proficiencyText: 'B2', certificateName: 'IELTS', score: '6.5'}
    ],
    sectionItems: [
      {
        sectionCode: 'ACTIVITY',
        items: [
          {
            title: 'Tình nguyện viên',
            subtitle: 'Câu lạc bộ A',
            startDate: '2021',
            endDate: '2022',
            url: null,
            description: '<p>Tổ chức sự kiện hướng nghiệp cho sinh viên.</p>'
          }
        ]
      },
      {
        sectionCode: 'ADDITIONAL_INFO',
        items: [
          {
            title: 'Giấy phép lái xe',
            subtitle: 'Hạng B2',
            startDate: null, endDate: null, url: null, description: null
          }
        ]
      }
    ]
  };
}
