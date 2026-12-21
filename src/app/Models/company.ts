// Doanh nghiệp ở góc nhìn quản trị.

import {SortDirection} from './adminUser';

/**
 * Trạng thái xác minh của CÔNG TY — bốn giá trị.
 *
 * Đừng lẫn với trạng thái của một HỒ SƠ xác minh (VerificationStatus trong
 * verification.ts) chỉ có ba giá trị PENDING/APPROVED/REJECTED. Công ty có thêm
 * NOT_SUBMITTED (chưa nộp) và dùng VERIFIED thay cho APPROVED.
 */
export type CompanyVerificationStatus = 'NOT_SUBMITTED' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export const COMPANY_VERIFICATION_STATUSES: CompanyVerificationStatus[] =
  ['NOT_SUBMITTED', 'PENDING', 'VERIFIED', 'REJECTED'];

export type CompanyType =
  | 'ENTERPRISE'
  | 'LIMITED_LIABILITY_COMPANY'
  | 'SINGLE_MEMBER_LLC'
  | 'MULTI_MEMBER_LLC'
  | 'JOINT_STOCK_COMPANY'
  | 'PARTNERSHIP_COMPANY'
  | 'PRIVATE_ENTERPRISE'
  | 'BUSINESS_HOUSEHOLD'
  | 'COOPERATIVE';

export const COMPANY_TYPES: CompanyType[] = [
  'ENTERPRISE', 'LIMITED_LIABILITY_COMPANY', 'SINGLE_MEMBER_LLC', 'MULTI_MEMBER_LLC',
  'JOINT_STOCK_COMPANY', 'PARTNERSHIP_COMPANY', 'PRIVATE_ENTERPRISE',
  'BUSINESS_HOUSEHOLD', 'COOPERATIVE'
];

/**
 * Một dòng trong danh sách `GET admin/companies`. Gọn hơn bản chi tiết nhiều.
 *
 * CẢNH BÁO: `name`, `taxCode`, `companyType` và cả khối địa chỉ ĐỀU CÓ THỂ
 * NULL — kiểm chứng trên dữ liệu thật, 4/7 dòng rỗng cả ba. Đó là tài khoản
 * doanh nghiệp đã đăng ký nhưng chưa điền hồ sơ. Swagger khai các trường này
 * là `string` nên không thấy được điều đó.
 *
 * Nối thẳng vào khoá dịch là ra chuỗi `co.type.null` hiện trên màn hình, nên
 * mọi chỗ dùng phải canh null trước.
 */
export interface CompanySummary {
  id: number;
  name: string | null;
  tradeName: string | null;
  taxCode: string | null;
  companyType: string | null;
  verificationStatus: string;
  ownerUserId: number | null;
  ownerEmail: string | null;
  ownerFullName: string | null;
  provinceName: string | null;
  wardName: string | null;
  detailAddress: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface AdminDivision {
  code: number;
  name: string;
  nameEn: string | null;
  divisionType: string | null;
}

export interface CompanyAddress {
  id: number | null;
  detailAddress: string | null;
  longitude: number | null;
  latitude: number | null;
  ward: (AdminDivision & {provinceCode: number}) | null;
  province: AdminDivision | null;
}

/** `GET admin/companies/{id}`. Cũng là kiểu của `overview.company`. */
export interface CompanyDetail {
  id: number;
  /** Cho khoá lạc quan khi đổi trạng thái xác minh. */
  version: number;
  ownerUserId: number | null;
  ownerEmail: string | null;
  ownerFullName: string | null;
  /** Có thể null khi doanh nghiệp chưa điền hồ sơ — xem ghi chú ở CompanySummary. */
  companyType: string | null;
  taxCode: string | null;
  name: string | null;
  tradeName: string | null;
  tradeNameSameAsRegisteredName: boolean;
  /** Giấy phép kinh doanh đã nộp. Đi qua toFileUrl trước khi mở. */
  tradeLicenseUrl: string | null;
  website: string | null;
  noWebsite: boolean;
  activityFieldCodes: string[] | null;
  mainActivityCode: string | null;
  market: string | null;
  targetCustomers: string | null;
  phone: string | null;
  address: CompanyAddress | null;
  logoUrl: string | null;
  logoFileId: number | null;
  noLogo: boolean;
  description: string | null;
  employeeBenefits: string | null;
  imageUrls: string[] | null;
  imageFileIds: number[] | null;
  verificationStatus: string;
  verificationNote: string | null;
  latestVerificationRequestId: number | null;
  latestVerificationRequestStatus: string | null;
  latestVerificationSubmittedAt: string | null;
  latestVerificationReviewedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

/**
 * `GET admin/companies/{id}/overview` — CHỈ là số đếm, KHÔNG kèm hồ sơ.
 *
 * Shape này đã đổi trong lần deploy 29/10/2026. Bản cũ trả
 * `{company, postCount, applicationCount, postsByStatus, applicationsByStatus}`;
 * bản mới bỏ `company` và cả hai trường đơn ứng tuyển. Vì màn chi tiết từng
 * lấy hồ sơ từ `overview.company`, đổi này làm cả màn trắng trơn mà không báo
 * lỗi gì — HTTP vẫn 200, `success` vẫn true.
 *
 * Nay hồ sơ lấy riêng từ `GET admin/companies/{id}`, và overview chỉ là phần
 * phụ: hỏng thì vẫn xem được hồ sơ.
 *
 * Số đơn ứng tuyển theo từng công ty thì KHÔNG còn endpoint admin nào trả —
 * cả nhóm `/admin/applications/*` đã bị bỏ cùng lần deploy đó.
 */
export interface CompanyOverview {
  companyId: number;
  postCount: number;
  /** Map mã trạng thái tin -> số lượng. Spec khai `object`, phải đọc động. */
  postsByStatus: Record<string, number> | null;
  generatedAt: string;
}

/**
 * Một dòng lịch sử xác minh. Dùng cho cả
 * `GET admin/companies/{id}/verification-histories` và mảng `histories` trong
 * bộ hồ sơ xác minh.
 */
export interface VerificationHistory {
  id: number;
  verificationRequestId: number | null;
  companyId: number;
  reviewerUserId: number | null;
  reviewerName: string | null;
  action: string;
  previousRequestStatus: string | null;
  newRequestStatus: string | null;
  previousCompanyStatus: string | null;
  newCompanyStatus: string | null;
  rejectionReason: string | null;
  note: string | null;
  reviewedAt: string;
}

/** Query của `GET admin/companies`. Trường rỗng thì không gửi. */
export interface CompanySearch {
  keyword: string;
  verificationStatus: CompanyVerificationStatus | '';
  companyType: CompanyType | '';
  /** Mã tỉnh/thành từ `GET addresses/provinces`. null là không lọc. */
  provinceCode?: number | null;
  /** Khoảng ngày tạo doanh nghiệp: From bao gồm, To LOẠI TRỪ, ISO có múi giờ. Rỗng thì không gửi. */
  createdFrom?: string;
  createdTo?: string;
  sortBy?: CompanySortField;
  sortDirection?: SortDirection;
  page: number;
  size: number;
}

/**
 * Trường sắp xếp backend chấp nhận (`normalizeSortBy` của AdminCompanyController;
 * trường lạ bị lặng lẽ đổi về createdAt). Bỏ `tradeName`, `taxCode`,
 * `companyType`, `verificationStatus`: hai cái sau đã có bộ lọc, hai cái đầu
 * không phải câu hỏi người tra cứu thật sự đặt ra.
 */
export type CompanySortField = 'createdAt' | 'lastModifiedAt' | 'name';

/** Cặp trường + chiều ghép sẵn, như USER_SORTS. Cách đầu là mặc định của backend nên không gửi. */
export const COMPANY_SORTS: {key: string; sortBy: CompanySortField; sortDirection: SortDirection}[] = [
  {key: 'createdAt-desc', sortBy: 'createdAt', sortDirection: 'desc'},
  {key: 'createdAt-asc', sortBy: 'createdAt', sortDirection: 'asc'},
  {key: 'lastModifiedAt-desc', sortBy: 'lastModifiedAt', sortDirection: 'desc'},
  {key: 'name-asc', sortBy: 'name', sortDirection: 'asc'}
];

/** Một tỉnh/thành của `GET addresses/provinces` — danh sách phẳng, không phân trang. */
export interface Province {
  code: number;
  name: string;
  nameEn: string | null;
  divisionType: string | null;
}

/** Body của `PATCH admin/companies/{id}/verification-status`. Cả ba đều bắt buộc. */
export interface CompanyVerificationStatusUpdate {
  expectedVersion: number;
  verificationStatus: CompanyVerificationStatus;
  note: string;
}

export const COMPANY_PAGE_SIZE = 20;

/** Đổi trạng thái công ty sang mã màu của chấm (bảng $s-* trong _tokens.scss). */
export function companyTone(status: string): 'wait' | 'done' | 'deny' | 'off' {
  switch (status) {
    case 'PENDING':
      return 'wait';
    case 'VERIFIED':
      return 'done';
    case 'REJECTED':
      return 'deny';
    default:
      // NOT_SUBMITTED: chưa nộp thì không phải lỗi, chỉ là chưa có gì.
      return 'off';
  }
}
