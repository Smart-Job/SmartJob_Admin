import {HttpClient} from '@angular/common/http';
import {Observable, tap} from 'rxjs';
import {API_URL} from '../app.constants';
import {ResponseBackend} from '../Models/response';
import {authHeaders, buildHeaders} from './apiHeader';
import {TokenService} from './tokenService';
import {User} from '../Models/user';

/** Phần data của login/refresh: token nằm ngoài, thông tin người dùng nằm trong `user`. */
interface AuthPayload {
  user?: Partial<User> | null;
  accessToken?: string;
  refreshToken?: string;
}

/**
 * Mẫu service cho dự án mới. Cách dùng trong component giữ nguyên như cũ:
 *   userService: UserService = new UserService(this.http);
 *
 * Copy khối hàm bên dưới để thêm API mới.
 */
export class UserService {
  constructor(private http: HttpClient) {
  }

  tokenService: TokenService = new TokenService();

  /**
   * Đăng nhập quản trị. Dùng auth/admin/login chứ không phải auth/login:
   * đây là cổng riêng cho tài khoản quản trị, cùng khuôn với auth/employer/login.
   * Body và response giữ nguyên dạng {email, password} -> {accessToken, refreshToken, user}.
   */
  login(email: string, password: string): Observable<ResponseBackend> {
    const url = API_URL + 'auth/admin/login';
    const loginData = {
      email: email,
      password: password
    };
    return this.http.post<ResponseBackend>(url, loginData, {headers: buildHeaders()})
      .pipe(tap(response => {
        if (response.success) {
          this.updateUserData(response.data);
        }
      }));
  }

  loginWithGoogle(googleToken: string): Observable<ResponseBackend> {
    const url = API_URL + 'auth/google';
    const googleLoginData = {
      idToken: googleToken
    };
    return this.http.post<ResponseBackend>(url, googleLoginData, {headers: buildHeaders()})
      .pipe(tap(response => {
        if (response.success) {
          this.updateUserData(response.data);
        }
      }));
  }

  updateUserData(payload: unknown): void{
    const data = (payload ?? {}) as AuthPayload;
    const stored = this.tokenService.getUser();
    const info = (data.user ?? stored ?? {}) as User;
    const user: User = {
      id: info.id,
      email: info.email,
      fullName: info.fullName,
      role: info.role,
      roleNames: info.roleNames,
      permissions: info.permissions,
      active: info.active,
      emailVerified: info.emailVerified,
      accessToken: data.accessToken ?? stored?.accessToken ?? '',
      refreshToken: data.refreshToken ?? stored?.refreshToken ?? ''
    };
    localStorage.setItem('user', JSON.stringify(user));
  }

  refreshToken(): Observable<ResponseBackend> {
    const url = API_URL + 'auth/refresh-token';
    const body = {
      refreshToken: this.tokenService.getUser()?.refreshToken ?? ''
    }
    return this.http.post<ResponseBackend>(url, body, {headers: buildHeaders()})
      .pipe(tap(response => {
        if (response.success) {
          this.updateUserData(response.data);
        }
      }));
  }

  /**
   * Báo backend thu hồi phiên hiện tại. Phải gọi KHI TOKEN CÒN TRONG MÁY: xoá
   * trước rồi gọi thì lệnh đi không kèm token, backend trả 401 và phiên vẫn
   * sống ở phía nó.
   *
   * Lệnh này không tự xoá gì ở máy — nơi gọi quyết định, vì dọn phiên phải xảy
   * ra kể cả khi lệnh hỏng.
   */
  logout(): Observable<ResponseBackend> {
    const url = API_URL + 'auth/logout';
    return this.http.post<ResponseBackend>(url, {}, {headers: authHeaders()});
  }

  register(fullName: string, email: string, password: string, confirmPassword: string): Observable<ResponseBackend> {
    const url = API_URL + 'auth/register';
    const registerData = {
      fullName: fullName,
      email: email,
      password: password,
      confirmPassword: confirmPassword
    };
    return this.http.post<ResponseBackend>(url, registerData, {headers: buildHeaders()});
  }

  getCustomerInfo(): Observable<ResponseBackend> {
    const url = API_URL + 'user/info';
    return this.http.get<ResponseBackend>(url, {headers: authHeaders()});
  }

  editUser(name: string, address: string): Observable<ResponseBackend> {
    const url = API_URL + 'user';
    const changeUserData = {
      name: name,
      address: address
    };
    return this.http.put<ResponseBackend>(url, changeUserData, {headers: authHeaders()});
  }

  changePassword(oldPassword: string, newPassword: string, confirmPassword: string): Observable<ResponseBackend> {
    const url = API_URL + 'user/change-password';
    const changePasswordData = {
      oldPassword: oldPassword,
      newPassword: newPassword,
      confirmPassword: confirmPassword
    };
    return this.http.put<ResponseBackend>(url, changePasswordData, {headers: authHeaders()});
  }
}
