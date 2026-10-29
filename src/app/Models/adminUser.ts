// Người dùng ở góc nhìn quản trị.

import {Role} from './role';

/** Loại tài khoản, do backend phân. Khác với "vai trò" trong bảng phân quyền. */
export type UserKind = 'ADMIN' | 'EMPLOYER' | 'JOB_SEEKER';

export const USER_KINDS: UserKind[] = ['ADMIN', 'EMPLOYER', 'JOB_SEEKER'];

export interface AdminUser {
  id: number;
  version: number;
  email: string;
  fullName: string;
  /** Loại tài khoản (UserKind), không phải danh sách vai trò phân quyền. */
  role: string;
  status: string;
  active: boolean;
  emailVerified: boolean;
  lastLoginAt: string | null;
  companyId: number | null;
  companyName: string | null;
  createdAt: string;
}

/** GET /{userId} trả thêm danh sách vai trò đã gán. */
export interface AdminUserDetail extends AdminUser {
  roles: Role[];
}

/** Query của GET admin/users. Để trống trường nào thì không gửi trường đó. */
export interface UserSearch {
  keyword: string;
  role: UserKind | '';
  page: number;
  size: number;
}

export const USER_PAGE_SIZE = 20;
