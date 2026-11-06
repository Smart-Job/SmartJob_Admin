import {ComponentFixture, TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';

import {RiskAssessment} from '../../../Models/post';
import {PostRiskComponent} from './post-risk.component';

const done = (extra: object = {}): RiskAssessment => ({
  status: 'COMPLETED',
  result: {
    riskLevel: 'MEDIUM', riskScore: 42, summary: 'Cần xem', recommendedAction: 'REVIEW_CONTENT',
    findings: [{category: 'VAGUE_INFORMATION', severity: 'MEDIUM', evidence: '<b>trích</b>', explanation: 'Thiếu'}],
    humanDecisionRequired: true, analyzedAt: '2026-11-06T10:30:00Z',
    ...extra
  }
});

describe('PostRiskComponent', () => {

  let fixture: ComponentFixture<PostRiskComponent>;

  function show(assessment: RiskAssessment | null | undefined, compact = false, stalled = false): HTMLElement {
    fixture.componentInstance.assessment = assessment;
    fixture.componentInstance.compact = compact;
    fixture.componentInstance.stalled = stalled;
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({imports: [PostRiskComponent, TranslateModule.forRoot()]});
    fixture = TestBed.createComponent(PostRiskComponent);
  });

  it('tin chưa phân tích: danh sách để trống, chi tiết báo chưa có', () => {
    expect(show(undefined, true).querySelector('.stat')).toBeNull();
  });

  it('tin chưa phân tích ở màn chi tiết báo chưa có, không vỡ', () => {
    expect(show(null).textContent).toContain('risk.none');
  });

  it('PENDING không hiện điểm dù dữ liệu lạc có result', () => {
    const el = show({status: 'PENDING', result: done().result});
    expect(el.textContent).toContain('risk.full.PENDING');
    expect(el.querySelector('.rk-score')).toBeNull();
  });

  it('điểm 0 vẫn hiện', () => {
    expect(show(done({riskScore: 0, riskLevel: 'LOW'}), true).textContent).toContain('0/100');
  });

  it('COMPLETED thiếu result vẫn dựng được', () => {
    expect(show({status: 'COMPLETED', result: null}).querySelector('.rk-score')).toBeNull();
  });

  it('trích dẫn hiện như chữ thường, không thành thẻ HTML', () => {
    const quote = show(done()).querySelector('blockquote')!;
    expect(quote.textContent).toBe('<b>trích</b>');
    expect(quote.querySelector('b')).toBeNull();
  });

  it('findings rỗng thì báo không thấy dấu hiệu', () => {
    expect(show(done({findings: []})).textContent).toContain('risk.noFindings');
  });

  it('thiếu findings cũng không vỡ', () => {
    expect(show(done({findings: undefined})).textContent).toContain('risk.noFindings');
  });

  it('mã chưa có bản dịch thì hiện nguyên mã', () => {
    expect(show(done()).textContent).toContain('VAGUE_INFORMATION');
  });

  it('mức thấp không mang màu "an toàn"', () => {
    expect(fixture.componentInstance.toneOf('LOW')).toBe('off');
    expect(fixture.componentInstance.toneOf('HIGH')).toBe('deny');
  });

  it('UNAVAILABLE cho tải lại; FAILED thì không', () => {
    let reloads = 0;
    fixture.componentInstance.reload.subscribe(() => reloads += 1);
    const el = show({status: 'UNAVAILABLE'});
    (el.querySelector('button') as HTMLButtonElement).click();
    expect(reloads).toBe(1);

    expect(show({status: 'FAILED'}).querySelector('button')).toBeNull();
  });

  it('chờ quá lâu thì cho tải lại', () => {
    expect(show({status: 'PENDING'}, false, true).querySelector('button')).not.toBeNull();
  });
});
