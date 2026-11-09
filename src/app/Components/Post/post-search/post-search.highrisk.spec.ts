// Danh sách tin: bộ lọc `visibleHighRiskOnly` đọc từ địa chỉ (đường vào từ
// trang tổng quan), đi vào body; bật/tắt ghi lại địa chỉ và tải lại từ trang 0.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {NgZone} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {Router, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {PostSearchComponent} from './post-search.component';

const isSearch = (url: string) => url.endsWith('/admin/posts/search');
/** Điều hướng do component gây ra phải chạy trong zone, không thì Router cảnh báo. */
const inZone = (fn: () => void) => TestBed.inject(NgZone).run(fn);
const empty = {success: true, statusCode: 200, message: '', data: {content: [], totalElements: 0, totalPages: 0, number: 0}};

describe('PostSearchComponent — tin rủi ro cao đang công khai', () => {

  let fixture: ComponentFixture<PostSearchComponent>;
  let component: PostSearchComponent;
  let http: HttpTestingController;
  let router: Router;

  function next(): TestRequest {
    const request = http.expectOne(r => isSearch(r.url));
    request.flush(empty);
    return request;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PostSearchComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  function create(): void {
    fixture = TestBed.createComponent(PostSearchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => fixture.destroy());

  it('?visibleHighRiskOnly=true thì body gửi cờ đó, trang 0, và nút lọc bật sẵn', async () => {
    await TestBed.inject(NgZone).run(() => router.navigateByUrl('/?visibleHighRiskOnly=true'));
    create();

    const body = next().request.body;
    expect(body.visibleHighRiskOnly).toBeTrue();
    expect(body.page).toBe(0);
    expect('createdFrom' in body).toBeFalse();

    fixture.detectChanges();
    const chip = fixture.nativeElement.querySelector('.chip-high-risk') as HTMLButtonElement;
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(component.hasFilter).toBeTrue();
  });

  it('không có tham số thì không gửi cờ (false không có nghĩa "tin an toàn")', () => {
    create();
    expect('visibleHighRiskOnly' in next().request.body).toBeFalse();
  });

  it('tắt nút thì gỡ tham số khỏi địa chỉ và tải lại một lần, về trang 0', async () => {
    await TestBed.inject(NgZone).run(() => router.navigateByUrl('/?visibleHighRiskOnly=true&companyId=5'));
    create();
    next();
    component.page = 3;

    inZone(() => (fixture.nativeElement.querySelector('.chip-high-risk') as HTMLButtonElement).click());
    await fixture.whenStable();

    const body = next().request.body;
    expect('visibleHighRiskOnly' in body).toBeFalse();
    expect(body.companyId).toBe(5);
    expect(body.page).toBe(0);
    expect(router.url).toBe('/?companyId=5');
  });

  it('Bỏ bộ lọc gỡ luôn cờ rủi ro cao; Bỏ phạm vi giữ cờ đó', async () => {
    await TestBed.inject(NgZone).run(() => router.navigateByUrl('/?visibleHighRiskOnly=true&companyId=5'));
    create();
    next();

    inZone(() => component.clearScope());
    await fixture.whenStable();
    let body = next().request.body;
    expect(body.visibleHighRiskOnly).toBeTrue();
    expect('companyId' in body).toBeFalse();

    inZone(() => component.onClearFilters());
    await fixture.whenStable();
    body = next().request.body;
    expect('visibleHighRiskOnly' in body).toBeFalse();
    http.expectNone(r => isSearch(r.url));
  });
});
