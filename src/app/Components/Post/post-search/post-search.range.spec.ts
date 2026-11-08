// Danh sách tin: khoảng ngày tạo đi vào body của `POST admin/posts/search`
// (To LOẠI TRỪ, ISO kèm múi giờ); ô trống thì không có trường nào trong body.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {PostSearchComponent} from './post-search.component';

const isSearch = (url: string) => url.endsWith('/admin/posts/search');
const page = {
  success: true, statusCode: 200, message: '',
  data: {content: [], totalElements: 0, totalPages: 0, size: 20, number: 0}
};

describe('PostSearchComponent — khoảng ngày tạo', () => {

  let fixture: ComponentFixture<PostSearchComponent>;
  let component: PostSearchComponent;
  let http: HttpTestingController;

  function next(): TestRequest {
    const request = http.expectOne(r => isSearch(r.url));
    request.flush(page);
    return request;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PostSearchComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PostSearchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('ô trống thì body không có createdFrom/createdTo; chọn khoảng thì có, To là đầu ngày hôm sau', () => {
    expect(Object.keys(next().request.body).sort()).toEqual(['page', 'size']);

    component.createdFrom = '2026-11-01';
    component.createdTo = '2026-11-30';
    component.onSearch();
    const body = next().request.body;

    expect(body.createdFrom).toMatch(/^2026-11-01T00:00:00[+-]\d{2}:\d{2}$/);
    expect(body.createdTo).toMatch(/^2026-12-01T00:00:00[+-]\d{2}:\d{2}$/);
    expect(component.hasFilter).toBeTrue();
  });

  it('khoảng ngược thì không gọi backend; Bỏ bộ lọc xoá khoảng và tìm lại', () => {
    next();
    component.createdFrom = '2026-11-09';
    component.createdTo = '2026-11-08';
    component.onSearch();
    fixture.detectChanges();
    http.expectNone(r => isSearch(r.url));
    expect(fixture.nativeElement.querySelector('.range-bad')).not.toBeNull();

    component.onClearFilters();
    expect('createdFrom' in next().request.body).toBeFalse();
  });
});
