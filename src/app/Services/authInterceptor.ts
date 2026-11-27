import {HttpClient, HttpErrorResponse, HttpInterceptorFn} from '@angular/common/http';
import {inject} from '@angular/core';
import {catchError, finalize, map, Observable, shareReplay, switchMap, throwError} from 'rxjs';
import {TokenService} from './tokenService';
import {UserService} from './userService';

let refreshInFlight: Observable<string> | null = null;

// Các URL không được chạy qua cơ chế refresh: bản thân chúng là lúc chưa có
// phiên, 401 ở đây nghĩa là sai mật khẩu chứ không phải token hết hạn.
//
// Lưu ý 'auth/admin/login' phải liệt kê riêng: so khớp ở đây là includes(),
// mà chuỗi 'auth/admin/login' KHÔNG chứa 'auth/login'.
// 'auth/logout' phải có mặt: đăng xuất với token đã hết hạn thì backend trả
// 401, và bộ bắt lỗi bên dưới sẽ đi làm mới token rồi đá về màn đăng nhập kèm
// lời than "phiên đã hết hạn" — giữa lúc người dùng đang chủ động thoát ra.
const SKIP_URLS = [
  'auth/refresh-token',
  'auth/admin/login',
  'auth/login',
  'auth/google',
  'auth/logout',
  'register'
];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (SKIP_URLS.some(url => req.url.includes(url))) {
    return next(req);
  }

  const http = inject(HttpClient);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const tokenService = new TokenService();
      if (error.status !== 401 || !tokenService.getUser()?.refreshToken) {
        return throwError(() => error);
      }
      return refreshAccessToken(http).pipe(
        switchMap(accessToken => next(req.clone({
          setHeaders: {Authorization: `Bearer ${accessToken}`}
        })))
      );
    })
  );
};

function refreshAccessToken(http: HttpClient): Observable<string> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const userService = new UserService(http);
  const tokenService = new TokenService();

  refreshInFlight = userService.refreshToken().pipe(
    map(response => {
      const accessToken = response.success ? (response.data as {accessToken?: string} | null)?.accessToken : null;
      if (!accessToken) {
        throw new Error('SESSION_EXPIRED');
      }
      return accessToken as string;
    }),
    catchError(error => {
      tokenService.clearToken();
      return throwError(() => error);
    }),
    finalize(() => {
      refreshInFlight = null;
    }),
    shareReplay({bufferSize: 1, refCount: false})
  );

  return refreshInFlight;
}
