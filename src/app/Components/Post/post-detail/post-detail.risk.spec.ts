// Chi tiết tin: hỏi lại chỉ được đổi khối đánh giá, `version` phải giữ nguyên.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed, fakeAsync, tick} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {PostDetailComponent} from './post-detail.component';

const POLL_MS = 10000;
const isOne = (url: string) => /admin\/posts\/68$/.test(url);
const post = (riskAssessment: unknown, version = 1) => ({
  success: true, statusCode: 200, message: '',
  data: {id: 68, title: 'Tin', status: 'ACTIVE', moderationStatus: 'NOT_SUBMITTED', publicationHeld: false, version, riskAssessment}
});

describe('PostDetailComponent — AI rà soát', () => {

  let fixture: ComponentFixture<PostDetailComponent>;
  let http: HttpTestingController;

  function start(riskAssessment: unknown): void {
    fixture.detectChanges();
    http.expectOne(r => isOne(r.url)).flush(post(riskAssessment));
    fixture.detectChanges();
  }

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
  });

  it('chỉ cập nhật đánh giá, giữ nguyên version, xong thì dừng', fakeAsync(() => {
    start({status: 'PENDING'});

    tick(POLL_MS);
    http.expectOne(r => isOne(r.url)).flush(post({status: 'COMPLETED', result: {riskScore: 42}}, 9));
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.post!.riskAssessment?.status).toBe('COMPLETED');
    expect(component.post!.version).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('42');

    tick(POLL_MS * 3);
    http.expectNone(r => isOne(r.url));
    fixture.destroy();
  }));

  it('hỏi lại không đóng ô lý do đang gõ', fakeAsync(() => {
    start({status: 'PENDING'});
    const component = fixture.componentInstance;
    component.ask('hide');
    component.reason = 'đang gõ';

    tick(POLL_MS);
    http.expectOne(r => isOne(r.url)).flush(post({status: 'PENDING'}));

    expect(component.pending).toBe('hide');
    expect(component.reason).toBe('đang gõ');
    fixture.destroy();
  }));

  it('UNAVAILABLE: không tự hỏi lại, bấm tải lại mới gọi', fakeAsync(() => {
    start({status: 'UNAVAILABLE'});
    tick(POLL_MS * 3);
    http.expectNone(r => isOne(r.url));

    fixture.componentInstance.refreshRisk();
    http.expectOne(r => isOne(r.url)).flush(post({status: 'COMPLETED', result: {riskScore: 7}}));
    expect(fixture.componentInstance.post!.riskAssessment?.status).toBe('COMPLETED');
    fixture.destroy();
  }));

  it('rời màn thì dừng hỏi', fakeAsync(() => {
    start({status: 'PENDING'});
    fixture.destroy();
    tick(POLL_MS * 3);
    http.expectNone(r => isOne(r.url));
  }));
});
