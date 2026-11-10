// Danh sách doanh nghiệp: lọc theo tỉnh/thành (danh mục từ addresses/provinces)
// và sắp xếp đi đúng vào query của `GET admin/companies`; ô trống không gửi.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {CompanyListComponent} from './company-list.component';

const isCompanies = (url: string) => url.endsWith('/admin/companies');
const isProvinces = (url: string) => url.endsWith('/addresses/provinces');
const empty = {success: true, statusCode: 200, message: '', data: {items: [], page: 0, totalPages: 0, totalItems: 0}};
const provinces = {
  success: true, statusCode: 200, message: '',
  data: [
    {code: 1, name: 'Thành phố Hà Nội', nameEn: 'Ha Noi', divisionType: 'thành phố trung ương'},
    {code: 79, name: 'Thành phố Hồ Chí Minh', nameEn: 'Ho Chi Minh', divisionType: 'thành phố trung ương'}
  ]
};

describe('CompanyListComponent — bộ lọc', () => {

  let fixture: ComponentFixture<CompanyListComponent>;
  let component: CompanyListComponent;
  let http: HttpTestingController;

  function next(): TestRequest {
    const request = http.expectOne(r => isCompanies(r.url));
    request.flush(empty);
    return request;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CompanyListComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CompanyListComponent);
    component = fixture.componentInstance;
  });

  it('tải danh mục tỉnh/thành và lần tìm đầu không gửi bộ lọc rỗng hay sắp xếp mặc định', () => {
    fixture.detectChanges();
    http.expectOne(r => isProvinces(r.url)).flush(provinces);
    const params = next().request.params;

    expect(component.provinces.length).toBe(2);
    expect(params.keys().sort()).toEqual(['page', 'size']);
  });

  it('chọn tỉnh gửi provinceCode là số và về trang 0; chọn lại "mọi tỉnh" thì thôi gửi', () => {
    fixture.detectChanges();
    http.expectOne(r => isProvinces(r.url)).flush(provinces);
    next();

    component.page = 4;
    component.setProvince(79);
    let params = next().request.params;
    expect(params.get('provinceCode')).toBe('79');
    expect(params.get('page')).toBe('0');
    expect(component.hasFilter).toBeTrue();

    component.setProvince(null);
    params = next().request.params;
    expect(params.has('provinceCode')).toBeFalse();
  });

  it('đổi sắp xếp gửi cặp sortBy + sortDirection theo đúng tên trường backend nhận', () => {
    fixture.detectChanges();
    http.expectOne(r => isProvinces(r.url)).flush(provinces);
    next();

    component.setSort('lastModifiedAt-desc');
    const params = next().request.params;

    expect(params.get('sortBy')).toBe('lastModifiedAt');
    expect(params.get('sortDirection')).toBe('desc');
  });

  it('danh mục tỉnh hỏng thì giấu ô tỉnh, màn vẫn tìm bình thường', () => {
    fixture.detectChanges();
    http.expectOne(r => isProvinces(r.url)).flush('lỗi', {status: 500, statusText: 'Server Error'});
    next();
    fixture.detectChanges();

    expect(component.provinces).toEqual([]);
    expect(fixture.nativeElement.querySelector('app-combobox[name="province"]')).toBeNull();
  });
});
