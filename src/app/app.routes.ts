import {Routes} from '@angular/router';

import {authGuard} from './Services/authGuard';

/**
 * Mọi màn hình đều nạp LƯỜI bằng loadComponent.
 *
 * Import thẳng component vào đây thì mở trang đăng nhập cũng phải tải kèm mọi
 * màn hình khác. Nó còn đóng chu trình import: app.config -> app.routes ->
 * component -> service -> app.config, và chu trình đó từng làm component trong
 * `imports: [...]` thành undefined (lỗi 'Cannot read properties of undefined
 * (reading ɵcmp)'). Tách lười thì app.routes không còn kéo component nào.
 *
 * LƯU Ý THỨ TỰ: route cụ thể phải khai TRƯỚC route có tham số, nếu không ':id'
 * ăn luôn khúc sau — /resume-templates/create sẽ mở màn chi tiết với id
 * "create".
 */
export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./Components/Auth/login/login.component')
      .then(m => m.LoginComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./Components/Auth/register/register.component')
      .then(m => m.RegisterComponent)
  },

  // ---------- Template CV ----------
  {
    path: 'resume-templates',
    loadComponent: () => import('./Components/ResumeTemplate/resume-template-list/resume-template-list.component')
      .then(m => m.ResumeTemplateListComponent),
    canActivate: [authGuard]
  },
  {
    path: 'resume-templates/create',
    loadComponent: () => import('./Components/ResumeTemplate/create-resume-template/create-resume-template.component')
      .then(m => m.CreateResumeTemplateComponent),
    canActivate: [authGuard]
  },
  // Chi tiết kiêm sửa: dùng LẠI chính component của màn tạo.
  {
    path: 'resume-templates/:id',
    loadComponent: () => import('./Components/ResumeTemplate/create-resume-template/create-resume-template.component')
      .then(m => m.CreateResumeTemplateComponent),
    canActivate: [authGuard]
  },

  // ---------- Duyệt xác minh doanh nghiệp ----------
  {
    path: 'company-verification',
    loadComponent: () => import('./Components/Verification/verification-queue/verification-queue.component')
      .then(m => m.VerificationQueueComponent),
    canActivate: [authGuard]
  },
  {
    path: 'company-verification/:id',
    loadComponent: () => import('./Components/Verification/verification-detail/verification-detail.component')
      .then(m => m.VerificationDetailComponent),
    canActivate: [authGuard]
  },

  // ---------- Doanh nghiệp ----------
  {
    path: 'companies',
    loadComponent: () => import('./Components/Company/company-list/company-list.component')
      .then(m => m.CompanyListComponent),
    canActivate: [authGuard]
  },
  {
    path: 'companies/:id',
    loadComponent: () => import('./Components/Company/company-detail/company-detail.component')
      .then(m => m.CompanyDetailComponent),
    canActivate: [authGuard]
  },

  // ---------- Kiểm duyệt tin tuyển dụng ----------
  {
    path: 'posts',
    loadComponent: () => import('./Components/Post/post-queue/post-queue.component')
      .then(m => m.PostQueueComponent),
    canActivate: [authGuard]
  },
  {
    path: 'posts/:id',
    loadComponent: () => import('./Components/Post/post-detail/post-detail.component')
      .then(m => m.PostDetailComponent),
    canActivate: [authGuard]
  },

  // ---------- Người dùng và vai trò của họ ----------
  // Không có route /roles: cổng quản trị chỉ gán vai trò, không tạo sửa xoá.
  {
    path: 'users',
    loadComponent: () => import('./Components/AdminUser/user-list/user-list.component')
      .then(m => m.UserListComponent),
    canActivate: [authGuard]
  },
  {
    path: 'users/:id',
    loadComponent: () => import('./Components/AdminUser/user-roles/user-roles.component')
      .then(m => m.UserRolesComponent),
    canActivate: [authGuard]
  },

  // Bỏ trang home nên mở gốc là vào thẳng đăng nhập.
  {path: '', redirectTo: '/login', pathMatch: 'full'},
];
