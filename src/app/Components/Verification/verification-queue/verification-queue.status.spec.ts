// Hàng đợi xác minh: `?status=` trên địa chỉ chọn sẵn trạng thái — đường vào
// từ ô "hồ sơ chờ xác minh" của trang tổng quan. Giá trị lạ thì bỏ qua.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {NgZone} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {Router, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {VerificationQueueComponent} from './verification-queue.component';

const isQueue = (url: string) => url.endsWith('/admin/company-verification-requests');
const empty = {success: true, statusCode: 200, message: '', data: {items: [], page: 0, totalPages: 0, totalItems: 0}};

describe('VerificationQueueComponent — trạng thái từ địa chỉ', () => {

  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [VerificationQueueComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
  });

  async function statusSentFor(url: string): Promise<string | null> {
    await TestBed.inject(NgZone).run(() => TestBed.inject(Router).navigateByUrl(url));
    TestBed.createComponent(VerificationQueueComponent).detectChanges();
    const request = http.expectOne(r => isQueue(r.url));
    request.flush(empty);
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.has('submittedFrom')).toBeFalse();
    return request.request.params.get('status');
  }

  it('link từ trang tổng quan mở đúng PENDING, trang 0, không khoảng ngày', async () => {
    expect(await statusSentFor('/?status=PENDING')).toBe('PENDING');
  });

  it('trạng thái hợp lệ khác cũng chọn sẵn được', async () => {
    expect(await statusSentFor('/?status=APPROVED')).toBe('APPROVED');
  });

  it('giá trị lạ thì giữ mặc định PENDING', async () => {
    expect(await statusSentFor('/?status=bogus')).toBe('PENDING');
  });
});
