// Chi tiết tin: tô trích dẫn của AI trong nội dung, và bấm dấu hiệu thì tới đúng chỗ tô.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed, fakeAsync, tick} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {EVIDENCE_FLASH_MS, PostDetailComponent} from './post-detail.component';

const isOne = (url: string) => /admin\/posts\/68$/.test(url);

const post = {
  success: true, statusCode: 200, message: '',
  data: {
    id: 68, title: 'Tuyển gấp, KHÔNG cần kinh nghiệm', status: 'ACTIVE', moderationStatus: 'NOT_SUBMITTED',
    publicationHeld: false, version: 1,
    description: '<p>Ứng viên nộp <b>phí giữ chỗ</b> 500k.</p><p>Liên hệ Zalo 0901</p><script>alert(1)</script>',
    riskAssessment: {
      status: 'COMPLETED',
      result: {
        riskLevel: 'HIGH', riskScore: 80,
        findings: [
          {category: 'PAYMENT_REQUEST', severity: 'HIGH', evidence: 'nộp phí giữ chỗ', explanation: 'Đòi tiền'},
          {category: 'OFF_PLATFORM_CONTACT', severity: 'MEDIUM', evidence: 'liên hệ zalo', explanation: 'Kéo ra ngoài'},
          {category: 'OTHER', severity: 'LOW', evidence: 'lương 50 triệu', explanation: 'Không có trong phần hiện'},
          {category: 'UNREALISTIC_OFFER', severity: 'LOW', evidence: 'không cần kinh nghiệm', explanation: 'Ở tiêu đề'}
        ]
      }
    }
  }
};

describe('PostDetailComponent — tô trích dẫn AI', () => {

  let fixture: ComponentFixture<PostDetailComponent>;
  let http: HttpTestingController;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PostDetailComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        {provide: ActivatedRoute, useValue: {snapshot: {paramMap: convertToParamMap({id: '68'})}}}
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PostDetailComponent);
    host = fixture.nativeElement;
    // Gắn vào trang để getElementById tìm được chỗ tô.
    document.body.appendChild(host);
    fixture.detectChanges();
    http.expectOne(r => isOne(r.url)).flush(post);
    http.match(() => true).forEach(request => request.flush({success: true, data: {items: []}}));
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    host.remove();
  });

  it('tô đúng chữ trong tiêu đề và mô tả, mô tả hiện ở dạng chữ trơn', () => {
    const marks = Array.from(host.querySelectorAll('mark.ev')).map(m => m.textContent);
    expect(marks).toContain('KHÔNG cần kinh nghiệm');
    expect(marks).toContain('nộp phí giữ chỗ');
    expect(marks).toContain('Liên hệ Zalo');

    const prose = host.querySelector('.prose p')!;
    expect(prose.textContent).toContain('Ứng viên nộp phí giữ chỗ 500k.');
    expect(prose.querySelector('b, script')).toBeNull();
    expect(prose.textContent).not.toContain('alert');
  });

  it('dấu hiệu không có trong phần hiển thị thì không có chỗ tới, và nói rõ', () => {
    const anchors = fixture.componentInstance.evidenceAnchors;
    expect(anchors[0]).toBeTruthy();
    expect(anchors[2]).toBeNull();
    expect(host.textContent).toContain('risk.notInContent');
    expect(host.querySelectorAll('.rk-locate').length).toBe(3);
  });

  it('bấm "Xem trong tin": cuộn tới, dời focus, làm nổi rồi tự tắt', fakeAsync(() => {
    const component = fixture.componentInstance;
    const target = document.getElementById(component.evidenceAnchors[1]!)!;
    const scroll = spyOn(target, 'scrollIntoView');

    (host.querySelectorAll('.rk-locate')[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(scroll).toHaveBeenCalled();
    expect(document.activeElement).toBe(target);
    expect(target.classList).toContain('ev--on');
    expect(host.querySelectorAll('.rk-findings li')[1].classList).toContain('is-on');

    tick(EVIDENCE_FLASH_MS);
    fixture.detectChanges();
    expect(target.classList).not.toContain('ev--on');
  }));
});
