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

  // ---------- Tổng quan ----------
  {
    path: 'dashboard',
    loadComponent: () => import('./Components/Dashboard/dashboard/dashboard.component')
      .then(m => m.DashboardComponent),
    canActivate: [authGuard]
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

  // ---------- Tin tuyển dụng ----------
  //
  // MỘT màn danh sách duy nhất. Màn hàng đợi kiểm duyệt đã bỏ: nó chỉ lọc được
  // theo trạng thái kiểm duyệt, mà `POST /admin/posts/search` của màn này làm
  // được đúng việc đó và còn lọc thêm theo vòng đời tin, doanh nghiệp, tài
  // khoản người đăng. Việc ẩn / gỡ ẩn tin giờ làm ngay trong hàng.
  {
    path: 'posts',
    loadComponent: () => import('./Components/Post/post-search/post-search.component')
      .then(m => m.PostSearchComponent),
    canActivate: [authGuard]
  },
  {
    path: 'posts/:id',
    loadComponent: () => import('./Components/Post/post-detail/post-detail.component')
      .then(m => m.PostDetailComponent),
    canActivate: [authGuard]
  },

  // ---------- Người dùng ----------
  //
  // Tra cứu rồi mở hồ sơ tài khoản để xem tổng quan, lịch sử khoá/mở và khoá
  // hoặc mở tài khoản. KHÔNG có màn gán vai trò: backend đã bỏ hẳn khu vai
  // trò/quyền trong lần deploy 29/10/2026 — `GET /admin/roles`,
  // `POST /admin/users/{id}/roles` và `DELETE /admin/users/{id}/roles/{roleId}`
  // đều trả 404, và không có endpoint thay thế.
  {
    path: 'users',
    loadComponent: () => import('./Components/AdminUser/user-list/user-list.component')
      .then(m => m.UserListComponent),
    canActivate: [authGuard]
  },
  {
    path: 'users/:id',
    loadComponent: () => import('./Components/AdminUser/user-detail/user-detail.component')
      .then(m => m.UserDetailComponent),
    canActivate: [authGuard]
  },

  // ---------- Bán gói ----------
  //
  // Cả 16 endpoint của khu này đòi quyền `payment_admin_read`, và tài khoản
  // quản trị hiện có KHÔNG có quyền đó (kiểm 31/10/2026) — kể cả lệnh đọc cũng
  // trả 403. Các màn dựng theo spec, chưa soát được bằng dữ liệu thật.
  {
    path: 'plans',
    loadComponent: () => import('./Components/Subscription/plan-list/plan-list.component')
      .then(m => m.PlanListComponent),
    canActivate: [authGuard]
  },
  // PHẢI đứng trước 'plans/:id', nếu không ':id' ăn luôn chữ "create".
  {
    path: 'plans/create',
    loadComponent: () => import('./Components/Subscription/plan-form/plan-form.component')
      .then(m => m.PlanFormComponent),
    canActivate: [authGuard]
  },
  // Sửa dùng LẠI component của màn tạo.
  {
    path: 'plans/:id',
    loadComponent: () => import('./Components/Subscription/plan-form/plan-form.component')
      .then(m => m.PlanFormComponent),
    canActivate: [authGuard]
  },
  {
    path: 'subscriptions',
    loadComponent: () => import('./Components/Subscription/subscription-list/subscription-list.component')
      .then(m => m.SubscriptionListComponent),
    canActivate: [authGuard]
  },
  {
    path: 'subscriptions/companies/:companyId',
    loadComponent: () => import('./Components/Subscription/company-subscription/company-subscription.component')
      .then(m => m.CompanySubscriptionComponent),
    canActivate: [authGuard]
  },
  {
    path: 'payment-orders',
    loadComponent: () => import('./Components/Payment/order-list/order-list.component')
      .then(m => m.OrderListComponent),
    canActivate: [authGuard]
  },
  // Tham số là MÃ đơn (chuỗi), không phải id.
  {
    path: 'payment-orders/:code',
    loadComponent: () => import('./Components/Payment/order-detail/order-detail.component')
      .then(m => m.OrderDetailComponent),
    canActivate: [authGuard]
  },
  {
    path: 'call-billings',
    loadComponent: () => import('./Components/Payment/call-billing/call-billing.component')
      .then(m => m.CallBillingComponent),
    canActivate: [authGuard]
  },
  {
    path: 'revenue',
    loadComponent: () => import('./Components/Payment/revenue/revenue.component')
      .then(m => m.RevenueComponent),
    canActivate: [authGuard]
  },

  // Bỏ trang home nên mở gốc là vào thẳng đăng nhập.
  {path: '', redirectTo: '/login', pathMatch: 'full'},

  // Địa chỉ lạ (kể cả /index.html, bookmark cũ, link gõ sai): đưa về trang
  // đầu thay vì để Angular báo NG04002 và bỏ trang trắng.
  {path: '**', redirectTo: '/login'},
];
