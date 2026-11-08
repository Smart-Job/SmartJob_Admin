// Danh sách mẫu CV: khoảng ngày tạo đi vào body `POST admin/resume-templates/search`.
// Service gửi nguyên object nên ô trống phải là undefined để JSON bỏ hẳn trường.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {ResumeTemplateListComponent} from './resume-template-list.component';

const isSearch = (url: string) => url.endsWith('/admin/resume-templates/search');
const empty = {success: true, statusCode: 200, message: '', data: {items: [], page: 0, totalPages: 0, totalItems: 0}};

describe('ResumeTemplateListComponent — khoảng ngày tạo', () => {

  let fixture: ComponentFixture<ResumeTemplateListComponent>;
  let component: ResumeTemplateListComponent;
  let http: HttpTestingController;

  /** Đọc đúng chuỗi JSON sẽ lên dây, chứ không phải object còn mang trường undefined. */
  function next(): Record<string, unknown> {
    const request: TestRequest = http.expectOne(r => isSearch(r.url));
    request.flush(empty);
    return JSON.parse(request.request.serializeBody() as string);
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ResumeTemplateListComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ResumeTemplateListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('ô trống thì không lên dây; chọn khoảng thì gửi mốc có múi giờ, To là đầu ngày hôm sau', () => {
    const first = next();
    expect('createdFrom' in first).toBeFalse();
    expect('createdTo' in first).toBeFalse();

    component.createdFrom = '2026-11-08';
    component.createdTo = '2026-11-08';
    component.onSearch();
    const body = next();

    // Cùng một ngày vẫn hợp lệ: From 00:00 < To 00:00 hôm sau.
    expect(body['createdFrom']).toMatch(/^2026-11-08T00:00:00[+-]\d{2}:\d{2}$/);
    expect(body['createdTo']).toMatch(/^2026-11-09T00:00:00[+-]\d{2}:\d{2}$/);
  });

  it('khoảng ngược thì không gọi backend và báo trên màn', () => {
    next();
    component.createdFrom = '2026-11-09';
    component.createdTo = '2026-11-08';
    component.onSearch();
    fixture.detectChanges();

    http.expectNone(r => isSearch(r.url));
    expect(fixture.nativeElement.querySelector('.range-bad')).not.toBeNull();
  });
});
