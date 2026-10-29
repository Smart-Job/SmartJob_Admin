// Vai trò và quyền — CHỈ ĐỌC ở cổng quản trị.
//
// Không có màn tạo/sửa/xoá vai trò: vai trò do backend cài sẵn, admin chỉ gán
// chúng cho người dùng (xem Components/AdminUser/user-roles). Vì vậy ở đây
// không có RoleCreate/RoleUpdate.

export interface Permission {
  id: number;
  /** Mã quyền, ví dụ resume_template_manage. Backend dùng chuỗi này để chặn API. */
  name: string;
  description: string | null;
}

export interface Role {
  id: number;
  version: number;
  name: string;
  /** Mã hệ thống của vai trò backend cài sẵn. */
  systemCode: string | null;
  description: string | null;
  /** Vai trò mặc định gán cho người dùng mới. */
  defaultRole: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  /** Chỉ có ở GET /{id}, không có ở GET danh sách. */
  permissions?: Permission[];
}
