// Hàng đợi xác minh: khoảng ngày NỘP đi vào query `submittedFrom`/`submittedTo`
// (To LOẠI TRỪ), và màn rỗng vì khoảng ngày có đường ra riêng.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {VerificationQueueComponent} from './verification-queue.component';

const isQueue = (url: string) => url.endsWith('/admin/company-verification-requests');
const empty = {success: true, statusCode: 200, message: '', data: {items: [], page: 0, totalPages: 0, totalItems: 0}};

describe('VerificationQueueComponent — khoảng ngày nộp', () => {

  let fixture: ComponentFixture<VerificationQueueComponent>;
  let component: VerificationQueueComponent;
  let http: HttpTestingController;

  function next(): TestRequest {
    const request = http.expectOne(r => isQueue(r.url));
    request.flush(empty);
    return request;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [VerificationQueueComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VerificationQueueComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('lần tải đầu không gửi khoảng ngày; chọn khoảng thì gửi mốc có múi giờ, To là đầu ngày hôm sau', () => {
    expect(next().request.params.keys().sort()).toEqual(['page', 'size', 'status']);

    component.submittedFrom = '2026-11-01';
    component.submittedTo = '2026-11-08';
    component.onSearch();
    const params = next().request.params;

    expect(params.get('submittedFrom')).toMatch(/^2026-11-01T00:00:00[+-]\d{2}:\d{2}$/);
    expect(params.get('submittedTo')).toMatch(/^2026-11-09T00:00:00[+-]\d{2}:\d{2}$/);
    expect(params.get('status')).toBe('PENDING');
  });

  it('múi giờ dương lên dây thành %2B, không để server đọc thành dấu cách', () => {
    next();
    spyOn(Date.prototype, 'getTimezoneOffset').and.returnValue(-420);
    component.submittedTo = '2026-11-08';
    component.onSearch();
    const request = next().request;

    expect(request.urlWithParams).toContain('submittedTo=2026-11-09T00:00:00%2B07:00');
    expect(request.urlWithParams).not.toContain('+');
  });

  it('rỗng vì khoảng ngày thì có nút bỏ khoảng ngày, bấm là tìm lại không kèm khoảng', () => {
    next();
    component.submittedFrom = '2026-11-01';
    component.onSearch();
    next();
    fixture.detectChanges();

    const buttons = Array.from(fixture.nativeElement.querySelectorAll('.state-act .link-act')) as HTMLElement[];
    const clear = buttons.find(button => button.textContent?.includes('vrf.clearRange'));
    expect(clear).toBeDefined();
    // Đang lọc thì không mời "xem đã duyệt" — câu đó chỉ đúng khi hàng đợi sạch thật.
    expect(buttons.some(button => button.textContent?.includes('vrf.seeApproved'))).toBeFalse();

    clear!.click();
    expect(next().request.params.has('submittedFrom')).toBeFalse();
  });

  it('khoảng ngược thì không gọi backend và báo trên màn', () => {
    next();
    component.submittedFrom = '2026-11-09';
    component.submittedTo = '2026-11-08';
    component.onSearch();
    fixture.detectChanges();

    http.expectNone(r => isQueue(r.url));
    expect(fixture.nativeElement.querySelector('.range-bad')).not.toBeNull();
  });
});
