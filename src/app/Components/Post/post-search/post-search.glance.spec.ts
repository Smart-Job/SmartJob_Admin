// Danh sách tin: đếm và lọc rủi ro trên TRANG ĐANG XEM, hàng giả khi tải, màn rỗng có bước tiếp.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {PostSearchComponent} from './post-search.component';

const isSearch = (url: string) => url.endsWith('/admin/posts/search');

const row = (id: number, riskAssessment: unknown) =>
  ({id, title: 'Tin ' + id, status: 'ACTIVE', moderationStatus: 'NOT_SUBMITTED', publicationHeld: false, version: 1, riskAssessment});
const done = (riskLevel: string) => ({status: 'COMPLETED', result: {riskLevel, riskScore: 50}});

const page = (content: unknown[]) => ({
  success: true, statusCode: 200, message: '',
  data: {content, totalElements: content.length, totalPages: 1, size: 20, number: 0}
});

describe('PostSearchComponent — rủi ro trên trang này', () => {

  let fixture: ComponentFixture<PostSearchComponent>;
  let http: HttpTestingController;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PostSearchComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PostSearchComponent);
    host = fixture.nativeElement;
  });

  afterEach(() => fixture.destroy());

  function start(content: unknown[]): void {
    fixture.detectChanges();
    http.expectOne(r => isSearch(r.url)).flush(page(content));
    fixture.detectChanges();
  }

  it('đang tải thì hiện hàng giả và một câu cho trình đọc màn hình', () => {
    fixture.detectChanges();
    expect(host.querySelectorAll('.skel-row').length).toBeGreaterThan(0);
    expect(host.querySelector('.skel [role="status"]')?.textContent).toContain('common.loading');
    http.expectOne(r => isSearch(r.url)).flush(page([]));
    fixture.detectChanges();
    expect(host.querySelector('.skel-row')).toBeNull();
  });

  it('đếm cao/trung bình/đang phân tích trên trang, không tính thấp hay chưa phân tích', () => {
    start([row(1, done('HIGH')), row(2, done('HIGH')), row(3, done('MEDIUM')), row(4, done('LOW')),
      row(5, {status: 'PENDING'}), row(6, undefined), row(7, {status: 'FAILED'})]);
    expect(fixture.componentInstance.pageRisk).toEqual({high: 2, medium: 1, pending: 1});
    expect(host.querySelector('.risk-count')?.textContent).toContain('risk.page.high');
  });

  it('bật "chỉ rủi ro" thì chỉ còn tin cao/trung bình, không gọi lại server', () => {
    start([row(1, done('HIGH')), row(2, done('LOW')), row(3, done('MEDIUM')), row(4, undefined)]);
    const chip = host.querySelector('.risk-glance .chip') as HTMLButtonElement;
    expect(chip.textContent).toContain('risk.page.only');

    chip.click();
    fixture.detectChanges();

    http.expectNone(r => isSearch(r.url));
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(Array.from(host.querySelectorAll('.rows .row-name')).map(n => n.textContent)).toEqual(['Tin 1', 'Tin 3']);
  });

  it('bật lọc đóng khung hỏi lại của tin vừa bị ẩn đi', () => {
    start([row(1, done('HIGH')), row(2, done('LOW'))]);
    const component = fixture.componentInstance;
    component.ask(component.items[1], 'hide');
    component.toggleRiskOnly();
    expect(component.pendingId).toBeNull();
  });

  it('trang không có tin rủi ro: không có nút lọc, chỉ báo là chưa có', () => {
    start([row(1, done('LOW')), row(2, undefined)]);
    expect(host.querySelector('.risk-glance .chip')).toBeNull();
    expect(host.textContent).toContain('risk.page.none');
  });

  it('đang lọc mà trang hết tin rủi ro thì có nút hiện cả trang', () => {
    start([row(1, done('MEDIUM'))]);
    const component = fixture.componentInstance;
    component.toggleRiskOnly();
    component.items[0].riskAssessment = done('LOW') as never;
    fixture.detectChanges();

    expect(host.textContent).toContain('risk.page.onlyEmpty');
    const button = Array.from(host.querySelectorAll('.state .link-act'))
      .find(b => b.textContent?.includes('risk.page.showAll')) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect(host.querySelectorAll('.rows .row-name').length).toBe(1);
  });

  it('rỗng vì phạm vi doanh nghiệp thì có nút bỏ phạm vi', () => {
    start([]);
    // ngOnInit đọc phạm vi từ địa chỉ; đặt sau khi tải xong cũng là cùng trạng thái màn.
    fixture.componentInstance.companyId = 5;
    fixture.detectChanges();
    expect(host.querySelector('.state .link-act')?.textContent).toContain('pm.scopeClear');
  });
});
