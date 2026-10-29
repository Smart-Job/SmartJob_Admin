import {CommonModule} from '@angular/common';
import {Component, OnDestroy, OnInit} from '@angular/core';
import {Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {Menu} from '../../../Models/menu';
import {TokenService} from '../../../Services/tokenService';
import {LanguageSwitcherComponent} from '../language-switcher/language-switcher.component';

/**
 * Thanh menu dùng chung, đặt ở đầu mỗi trang bên trong ứng dụng:
 *   <app-menu></app-menu>
 *
 * Là một CỘT DỌC ghim mép trái. Menu fix cứng tại đây, không gọi API nữa.
 */
@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [CommonModule, TranslateModule, LanguageSwitcherComponent],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss'
})
export class MenuComponent implements OnInit, OnDestroy {

  /**
   * Thêm một mục thì thêm một phần tử vào mảng này. Mục nào chưa có màn hình
   * thì để `path` rỗng — nó vẫn hiện ra nhưng mờ đi và bấm không ăn, đỡ phải
   * dựng một route trống chỉ để menu khỏi gãy.
   */
  menu: Menu[] = [
    {
      labelKey: 'menu.resumeTemplates',
      // Mục cha chỉ để gom nhóm, không có màn hình riêng nên path rỗng. Có
      // children nên nút vẫn bấm được (không bị khoá như mục lá rỗng).
      path: '',
      icon: 'M11.5 2.5H6A1.5 1.5 0 0 0 4.5 4v12A1.5 1.5 0 0 0 6 17.5h8a1.5 1.5 0 0 0 1.5-1.5V6.5Z'
        + 'M11.5 2.5v4h4',
      children: [
        {
          labelKey: 'menu.templateList',
          path: '/resume-templates',
          exact: true,
          icon: 'M4.5 5.5h11M4.5 10h11M4.5 14.5h7'
        },
        {
          labelKey: 'menu.templateCreate',
          path: '/resume-templates/create',
          icon: 'M10 6.5v7M6.5 10h7'
        }
      ]
    },
    {
      labelKey: 'menu.companies',
      // Mục cha chỉ gom nhóm. Có children nên nút vẫn bấm được.
      path: '',
      icon: 'M4.5 17.5V5A1.5 1.5 0 0 1 6 3.5h5A1.5 1.5 0 0 1 12.5 5v12.5'
        + 'M12.5 8.5h2A1.5 1.5 0 0 1 16 10v7.5M3 17.5h14M7 7h2.5M7 10h2.5M7 13h2.5',
      children: [
        {
          labelKey: 'menu.verification',
          path: '/company-verification',
          exact: true,
          icon: 'M10 2.5 3.5 5v5.2c0 4 2.7 7.7 6.5 8.8 3.8-1.1 6.5-4.8 6.5-8.8V5L10 2.5Z'
            + 'M7.2 10.2 9.2 12.2l3.6-3.8'
        },
        {
          labelKey: 'menu.companyList',
          path: '/companies',
          exact: true,
          icon: 'M4.5 5.5h11M4.5 10h11M4.5 14.5h7'
        }
      ]
    },
    {
      labelKey: 'menu.postModeration',
      path: '/posts',
      exact: true,
      icon: 'M5 3.5h10A1.5 1.5 0 0 1 16.5 5v10A1.5 1.5 0 0 1 15 16.5H5A1.5 1.5 0 0 1 3.5 15V5'
        + 'A1.5 1.5 0 0 1 5 3.5ZM6.8 10.2 8.8 12.2l4.4-4.6'
    },
    {
      // Mục đơn, không gom nhóm: bỏ màn quản lý vai trò nên khu phân quyền chỉ
      // còn một màn duy nhất là gán vai trò cho người dùng.
      labelKey: 'menu.users',
      path: '/users',
      icon: 'M10 10.5a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8Z'
        + 'M3.8 17.2a6.2 6.2 0 0 1 12.4 0'
    }
  ];

  tokenService: TokenService = new TokenService();

  /** Cột đang thu về rãnh hẹp hay không. */
  collapsed: boolean = false;

  constructor(private router: Router) {
  }

  ngOnInit(): void {
    this.applyWidth();
  }

  ngOnDestroy(): void {
    // Trả biến về mặc định, nếu không thì màn hình nào không có thanh menu
    // (đăng nhập, đăng ký) vẫn bị chừa lề trái thừa ra.
    document.documentElement.style.removeProperty('--sidebar-w');
  }

  toggleCollapsed(): void {
    this.collapsed = !this.collapsed;
    this.applyWidth();
  }

  // Ghi biến CSS ở thẻ gốc chứ không phải trong component: trang nội dung nằm
  // ngoài component này, nó phải đọc được cùng một con số thì mới chừa đúng lề.
  // Giá trị lấy từ hai biến khai trong styles.scss nên ở đây không có con số
  // nào — đổi bề ngang chỉ sửa một chỗ.
  private applyWidth(): void {
    document.documentElement.style.setProperty(
      '--sidebar-w', this.collapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-expanded)');
  }

  isLoggedIn(): boolean {
    return this.tokenService.isLoggedIn();
  }

  onClickMenu(item: Menu): void {
    if (item.path) {
      this.router.navigate([item.path]);
    }
  }

  /**
   * Mục đang mở, để tô sáng trong cột dọc. Thiếu dấu "bạn đang ở đây" thì cả
   * cột chỉ là một danh sách chữ, không biết mình đứng đâu.
   *
   * Cắt bỏ phần query và fragment vì router.url mang theo cả hai. Khớp cả
   * route con để vào trang chi tiết không bị tắt sáng hết. Phải có dấu '/'
   * khi so tiền tố, không thì '/post' cũng khớp '/posts'.
   */
  isActive(item: Menu): boolean {
    if (!item.path) {
      return false;
    }
    const url = this.router.url.split(/[?#]/)[0];
    if (item.exact) {
      return url === item.path;
    }
    return url === item.path || url.startsWith(item.path + '/');
  }

  onLogOut(): void {
    this.tokenService.clearToken();
    this.router.navigate(['/login']);
  }
}
