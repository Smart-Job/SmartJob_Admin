import {CommonModule} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {Component, OnDestroy, OnInit} from '@angular/core';
import {Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {Menu} from '../../../Models/menu';
import {TokenService} from '../../../Services/tokenService';
import {UserService} from '../../../Services/userService';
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
      labelKey: 'menu.dashboard',
      path: '/dashboard',
      exact: true,
      icon: 'M3.5 16.5h13M6 16.5V11M10 16.5V6M14 16.5v-7'
    },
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
      // Mục đơn, không gom nhóm: khu tin chỉ còn một trang gốc (/posts) còn
      // màn chi tiết (/posts/:id) mở từ trong hàng. `exact` để trống nên mục
      // vẫn sáng khi đang đọc một tin.
      labelKey: 'menu.posts',
      path: '/posts',
      icon: 'M5 3.5h10A1.5 1.5 0 0 1 16.5 5v10A1.5 1.5 0 0 1 15 16.5H5A1.5 1.5 0 0 1 3.5 15V5'
        + 'A1.5 1.5 0 0 1 5 3.5ZM6.8 10.2 8.8 12.2l4.4-4.6'
    },
    {
      labelKey: 'menu.sales',
      // Mục cha chỉ gom nhóm. Có children nên nút vẫn bấm được.
      path: '',
      icon: 'M3.5 6.5h13v9A1.5 1.5 0 0 1 15 17H5a1.5 1.5 0 0 1-1.5-1.5v-9Z'
        + 'M7 6.5V5a3 3 0 0 1 6 0v1.5',
      children: [
        {
          labelKey: 'menu.revenue',
          path: '/revenue',
          exact: true,
          icon: 'M3.5 16.5h13M6 16.5V11M10 16.5V6M14 16.5v-7'
        },
        {
          // Không `exact`: vẫn sáng khi đang ở /plans/create hay /plans/3.
          labelKey: 'menu.plans',
          path: '/plans',
          icon: 'M4.5 5.5h11M4.5 10h11M4.5 14.5h7'
        },
        {
          labelKey: 'menu.subscriptions',
          path: '/subscriptions',
          icon: 'M5 4.5h10v11H5zM8 8h4M8 11h4'
        },
        {
          labelKey: 'menu.paymentOrders',
          path: '/payment-orders',
          icon: 'M3.5 6h13v8h-13zM3.5 9h13'
        },
        {
          labelKey: 'menu.callBillings',
          path: '/call-billings',
          exact: true,
          icon: 'M10 16.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM10 6.5V10l2.5 1.5'
        }
      ]
    },
    {
      // Mục đơn, không gom nhóm: khu này chỉ có một trang gốc (/users) còn hồ
      // sơ tài khoản (/users/:id) mở từ trong hàng, không đứng riêng ở menu.
      // `exact` để trống nên mục vẫn sáng khi đang ở màn hồ sơ.
      labelKey: 'menu.users',
      path: '/users',
      icon: 'M10 10.5a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8Z'
        + 'M3.8 17.2a6.2 6.2 0 0 1 12.4 0'
    }
  ];

  tokenService: TokenService = new TokenService();

  /** Cột đang thu về rãnh hẹp hay không. */
  collapsed: boolean = false;

  constructor(private router: Router, private http: HttpClient) {
  }

  userService: UserService = new UserService(this.http);

  /** Đang thoát ra: chặn bấm lần hai trong lúc chờ backend thu hồi phiên. */
  loggingOut: boolean = false;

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

  /**
   * Đã đăng nhập hay chưa — tính MỘT LẦN, không hỏi lại mỗi vòng vẽ.
   *
   * Hỏi lại thì mỗi lần là một lượt đọc localStorage, một JSON.parse cho đối
   * tượng người dùng và tới hai lượt giải mã JWT. Template hỏi vài lần, thanh
   * menu nằm trên mọi màn, và Angular chạy lại biểu thức template ở mỗi vòng
   * change detection — cộng lại thành một khoản phí thường trực cho một câu
   * trả lời không đổi.
   *
   * Thanh menu được dựng lại ở mỗi lần chuyển màn nên giá trị luôn kịp thời;
   * lúc đăng xuất thì tự tay hạ xuống false.
   */
  loggedIn: boolean = this.tokenService.isLoggedIn();

  isLoggedIn(): boolean {
    return this.loggedIn;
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

  /**
   * Thoát ra. Gọi backend TRƯỚC khi xoá token, vì lệnh thu hồi phiên cần chính
   * token đó; xoá trước thì lệnh đi tay không và phiên vẫn sống ở phía server.
   *
   * Lệnh hỏng cũng vẫn dọn sạch ở máy: không bao giờ được giữ người dùng lại
   * trong trạng thái đang-đăng-nhập chỉ vì mạng rớt.
   */
  onLogOut(): void {
    if (this.loggingOut) {
      return;
    }
    this.loggingOut = true;
    this.userService.logout().subscribe({
      next: () => this.finishLogOut(),
      error: () => this.finishLogOut()
    });
  }

  private finishLogOut(): void {
    this.tokenService.clearToken();
    this.loggedIn = false;
    this.router.navigate(['/login']);
  }
}
