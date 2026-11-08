// Danh sách người dùng: khoảng ngày tạo / đăng nhập và sắp xếp đi đúng vào
// query của `GET admin/users`, còn ô để trống thì không gửi.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {UserListComponent} from './user-list.component';

const isUsers = (url: string) => url.endsWith('/admin/users');
const empty = {success: true, statusCode: 200, message: '', data: {items: [], page: 0, totalPages: 0, totalItems: 0}};

describe('UserListComponent — bộ lọc', () => {

  let fixture: ComponentFixture<UserListComponent>;
  let component: UserListComponent;
  let http: HttpTestingController;

  function next(): TestRequest {
    const request = http.expectOne(r => isUsers(r.url));
    request.flush(empty);
    return request;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UserListComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UserListComponent);
    component = fixture.componentInstance;
  });

  it('lần tải đầu không gửi khoảng ngày, sắp xếp hay bộ lọc rỗng nào', () => {
    fixture.detectChanges();
    const params = next().request.params;

    expect(params.keys().sort()).toEqual(['page', 'size']);
  });

  it('gửi bốn mốc ngày dạng ISO, mốc "tới" là đầu ngày hôm sau, và về trang 0', () => {
    fixture.detectChanges();
    next();

    component.page = 3;
    component.createdFrom = '2026-11-01';
    component.createdTo = '2026-11-08';
    component.lastLoginFrom = '2026-10-01';
    component.lastLoginTo = '2026-10-31';
    component.onSearch();
    const params = next().request.params;

    expect(params.get('page')).toBe('0');
    expect(params.get('createdFrom')).toBe(new Date(2026, 10, 1).toISOString());
    expect(params.get('createdTo')).toBe(new Date(2026, 10, 9).toISOString());
    expect(params.get('lastLoginFrom')).toBe(new Date(2026, 9, 1).toISOString());
    expect(params.get('lastLoginTo')).toBe(new Date(2026, 10, 1).toISOString());
    expect(params.has('sortBy')).toBeFalse();
  });

  it('chỉ một đầu khoảng thì chỉ gửi đầu đó', () => {
    fixture.detectChanges();
    next();

    component.lastLoginTo = '2026-01-31';
    component.onSearch();
    const params = next().request.params;

    expect(params.has('lastLoginTo')).toBeTrue();
    expect(params.has('lastLoginFrom')).toBeFalse();
    expect(params.has('createdFrom')).toBeFalse();
    expect(params.has('createdTo')).toBeFalse();
  });

  it('đổi sắp xếp gửi cặp sortBy + sortDirection và về trang 0; về mặc định thì thôi gửi', () => {
    fixture.detectChanges();
    next();

    component.page = 2;
    component.setSort('lastLoginAt-asc');
    let params = next().request.params;
    expect(params.get('sortBy')).toBe('lastLoginAt');
    expect(params.get('sortDirection')).toBe('asc');
    expect(params.get('page')).toBe('0');

    component.setSort('createdAt-desc');
    params = next().request.params;
    expect(params.has('sortBy')).toBeFalse();
    expect(params.has('sortDirection')).toBeFalse();
  });

  it('khoảng ngược thì không gọi backend (sẽ là 400) và báo trên màn', () => {
    fixture.detectChanges();
    next();

    component.createdFrom = '2026-11-09';
    component.createdTo = '2026-11-08';
    component.onSearch();
    fixture.detectChanges();

    http.expectNone(r => isUsers(r.url));
    expect(fixture.nativeElement.querySelector('.range-bad')).not.toBeNull();
  });

  it('Bỏ bộ lọc xoá cả khoảng ngày nhưng giữ cách sắp xếp đang chọn', () => {
    fixture.detectChanges();
    next();
    component.setSort('email-asc');
    next();

    component.createdFrom = '2026-11-01';
    component.onClearFilters();
    const params = next().request.params;

    expect(params.has('createdFrom')).toBeFalse();
    expect(params.get('sortBy')).toBe('email');
    expect(component.hasFilter).toBeFalse();
  });
});
