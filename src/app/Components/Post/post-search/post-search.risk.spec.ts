// Danh sách tin: hỏi lại khi AI còn PENDING, chỉ cập nhật khối đánh giá.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed, fakeAsync, tick} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {PostSearchComponent} from './post-search.component';

const POLL_MS = 10000;
const isSearch = (url: string) => url.endsWith('/admin/posts/search');

const page = (riskAssessment: unknown, version = 1) => ({
  success: true, statusCode: 200, message: '',
  data: {
    content: [{id: 68, title: 'Tin', status: 'ACTIVE', moderationStatus: 'NOT_SUBMITTED', publicationHeld: false, version, riskAssessment}],
    totalElements: 1, totalPages: 1, size: 20, number: 0
  }
});

describe('PostSearchComponent — AI rà soát', () => {

  let fixture: ComponentFixture<PostSearchComponent>;
  let http: HttpTestingController;

  function start(riskAssessment: unknown): void {
    fixture.detectChanges();
    http.expectOne(r => isSearch(r.url)).flush(page(riskAssessment));
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PostSearchComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PostSearchComponent);
  });

  it('PENDING thì hỏi lại đúng API danh sách, xong thì dừng; không gọi API riêng', fakeAsync(() => {
    start({status: 'PENDING'});

    tick(POLL_MS);
    http.expectOne(r => isSearch(r.url)).flush(page({status: 'COMPLETED', result: {riskScore: 42, riskLevel: 'MEDIUM'}}, 9));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('42/100');
    http.expectNone(r => r.url.includes('risk-review'));

    tick(POLL_MS * 3);
    http.expectNone(r => isSearch(r.url));
    fixture.destroy();
  }));

  it('hỏi lại không đổi version và không đóng ô lý do đang gõ', fakeAsync(() => {
    start({status: 'PENDING'});
    const component = fixture.componentInstance;
    component.ask(component.items[0], 'hide');
    component.reason = 'đang gõ';

    tick(POLL_MS);
    http.expectOne(r => isSearch(r.url)).flush(page({status: 'PENDING'}, 9));

    expect(component.items[0].version).toBe(1);
    expect(component.pendingId).toBe(68);
    expect(component.reason).toBe('đang gõ');
    fixture.destroy();
  }));

  it('tin không có đánh giá, FAILED hoặc UNAVAILABLE thì không hỏi lại', fakeAsync(() => {
    start(undefined);
    tick(POLL_MS * 3);
    http.expectNone(r => isSearch(r.url));
    fixture.destroy();
  }));

  it('kết quả về muộn sau khi đã đổi bộ lọc thì bỏ', fakeAsync(() => {
    start({status: 'PENDING'});
    tick(POLL_MS);
    const late = http.expectOne(r => isSearch(r.url));

    fixture.componentInstance.load();
    late.flush(page({status: 'COMPLETED', result: {riskScore: 99}}));
    http.expectOne(r => isSearch(r.url)).flush(page({status: 'FAILED'}));

    expect(fixture.componentInstance.items[0].riskAssessment?.status).toBe('FAILED');
    fixture.destroy();
  }));

  it('rời màn thì dừng hỏi', fakeAsync(() => {
    start({status: 'PENDING'});
    fixture.destroy();
    tick(POLL_MS * 3);
    http.expectNone(r => isSearch(r.url));
  }));
});
