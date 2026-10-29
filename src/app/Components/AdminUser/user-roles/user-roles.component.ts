// Gán vai trò cho một người dùng: /users/:id
//
// Hai endpoint riêng cho hai chiều — POST gán thêm (body là mảng thô id),
// DELETE bỏ một vai trò (id trên URL). Không có endpoint "đặt lại cả danh
// sách", nên màn này tính ra phần thêm và phần bỏ rồi gọi lần lượt.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnInit} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {concat} from 'rxjs';
import {AdminUserDetail} from '../../../Models/adminUser';
import {ResponseBackend} from '../../../Models/response';
import {Role} from '../../../Models/role';
import {AdminUserService} from '../../../Services/adminUserService';
import {RoleService} from '../../../Services/roleService';
import {ToastService} from '../../../Services/toastService';
import {TokenService} from '../../../Services/tokenService';
import {MenuComponent} from '../../Share/menu/menu.component';

@Component({
  selector: 'app-user-roles',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, MenuComponent],
  templateUrl: './user-roles.component.html',
  styleUrl: './user-roles.component.scss'
})
export class UserRolesComponent implements OnInit {
  userId: number | null = null;
  user: AdminUserDetail | null = null;

  /** Toàn bộ vai trò để bày ra cho tích chọn. */
  roles: Role[] = [];
  /** Vai trò đang tích. */
  picked = new Set<number>();
  /** Vai trò người dùng đang có lúc mở màn, để tính phần thêm và phần bỏ. */
  private original = new Set<number>();

  loading: boolean = false;
  loadError: string = '';
  saving: boolean = false;

  tokenService: TokenService = new TokenService();

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService,
              private toast: ToastService) {
  }

  adminUserService: AdminUserService = new AdminUserService(this.http);
  roleService: RoleService = new RoleService(this.http);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loadError = this.translate.instant('usr.notFound');
      return;
    }
    this.userId = Number(id);
    this.load();
  }

  load(): void {
    this.loading = true;
    this.loadError = '';

    // Bảng vai trò trước, rồi mới tới người dùng: danh sách đã gán chỉ có
    // nghĩa khi đã biết toàn bộ vai trò để đối chiếu.
    this.roleService.getRoles().subscribe({
      next: (response: ResponseBackend) => {
        this.roles = response.success && Array.isArray(response.data) ? response.data : [];
        this.loadUser();
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.loadError = this.readError(error);
      }
    });
  }

  private loadUser(): void {
    const id = this.userId;
    if (id === null) {
      this.loading = false;
      return;
    }

    this.adminUserService.getUser(id).subscribe({
      next: (response: ResponseBackend) => {
        this.loading = false;
        if (response.success && response.data) {
          this.user = response.data as AdminUserDetail;
          const ids = (this.user.roles ?? []).map(r => r.id);
          this.picked = new Set(ids);
          this.original = new Set(ids);
        } else {
          this.loadError = response.message || this.translate.instant('usr.loadFailed');
        }
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.loadError = this.readError(error);
      }
    });
  }

  private readError(error: HttpErrorResponse): string {
    if (error.status === 403) {
      return this.translate.instant('usr.noPermission');
    }
    if (error.status === 404) {
      return this.translate.instant('usr.notFound');
    }
    if (error.status === 0) {
      return this.translate.instant('common.networkError');
    }
    return error.error?.message ?? this.translate.instant('usr.loadFailed');
  }

  /* ---------- Chọn vai trò ---------- */

  isPicked(id: number): boolean {
    return this.picked.has(id);
  }

  toggleRole(id: number): void {
    if (this.picked.has(id)) {
      this.picked.delete(id);
    } else {
      this.picked.add(id);
    }
  }

  private get toAdd(): number[] {
    return [...this.picked].filter(id => !this.original.has(id));
  }

  private get toRemove(): number[] {
    return [...this.original].filter(id => !this.picked.has(id));
  }

  get changed(): boolean {
    return this.toAdd.length > 0 || this.toRemove.length > 0;
  }

  /* ---------- Lưu ---------- */

  onSave(): void {
    const id = this.userId;
    if (id === null || this.saving) {
      return;
    }
    if (!this.changed) {
      this.toast.info(this.translate.instant('usr.nothingChanged'));
      return;
    }
    if (!this.tokenService.isLoggedIn()) {
      this.toast.warning(this.translate.instant('usr.needLogin'));
      return;
    }

    const add = this.toAdd;
    const remove = this.toRemove;

    const calls = [];
    if (add.length) {
      calls.push(this.adminUserService.assignRoles(id, add));
    }
    // Mỗi vai trò bỏ là một request riêng — API không nhận danh sách.
    for (const roleId of remove) {
      calls.push(this.adminUserService.removeRole(id, roleId));
    }

    this.saving = true;
    let failed = false;

    // Chạy tuần tự: không nguyên tử nên nếu hỏng giữa đường thì tải lại để
    // thấy đúng trạng thái thật, đừng để màn hình nói khác server.
    concat(...calls).subscribe({
      next: (response: ResponseBackend) => {
        if (!response.success) {
          failed = true;
          this.toast.error(response.message || this.translate.instant('usr.saveFailed'));
        }
      },
      error: (error: HttpErrorResponse) => {
        this.saving = false;
        failed = true;
        this.toast.error(this.readError(error));
        this.load();
      },
      complete: () => {
        this.saving = false;
        if (!failed) {
          this.toast.success(this.translate.instant('usr.saved'));
        }
        // Đọc lại từ server trong cả hai trường hợp: đây là nguồn sự thật duy
        // nhất về việc vai trò nào thật sự đã được gán.
        this.load();
      }
    });
  }

  goList(): void {
    this.router.navigate(['/users']);
  }

  reload(): void {
    this.load();
  }
}
