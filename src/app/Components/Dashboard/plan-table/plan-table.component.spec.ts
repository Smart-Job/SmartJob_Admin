// Bảng hiệu quả gói: sắp xếp phía máy theo cột người dùng bấm, aria-sort đi
// theo, và bảng rỗng có trạng thái riêng.

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';

import {GroupState} from '../../../Models/dashboard';
import {PaymentStats, PlanPerformance} from '../../../Models/payment';
import {PlanTableComponent} from './plan-table.component';

const plan = (planCode: string, planName: string | null, successfulOrders: number, revenueVnd: number,
              activeCompaniesNow: number): PlanPerformance =>
  ({planCode, planName, successfulOrders, revenueVnd, activeCompaniesNow});

const ROWS = [
  plan('BASIC', 'Cơ bản', 5, 500000, 9),
  plan('PRO', 'Chuyên nghiệp', 2, 2000000, 1),
  plan('ANH', 'Ánh', 0, 0, 4)
];

function state(rows: PlanPerformance[]): GroupState<PaymentStats> {
  return {status: 'ready', message: '', data: {planPerformance: rows} as unknown as PaymentStats};
}

describe('PlanTableComponent', () => {

  let fixture: ComponentFixture<PlanTableComponent>;
  let component: PlanTableComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({imports: [PlanTableComponent, TranslateModule.forRoot()]});
    fixture = TestBed.createComponent(PlanTableComponent);
    component = fixture.componentInstance;
  });

  const codes = () => Array.from(fixture.nativeElement.querySelectorAll('tbody tr'))
    .map(tr => (tr as HTMLElement).querySelector('.plan-code')?.textContent?.trim());
  const header = (col: string) => fixture.nativeElement.querySelector(`button[data-col="${col}"]`) as HTMLButtonElement;
  const sortOf = (col: string) => header(col).closest('th')?.getAttribute('aria-sort');

  function click(col: string): void {
    header(col).click();
    fixture.detectChanges();
  }

  it('mặc định xếp doanh thu giảm dần; bấm cột khác rồi bấm lại thì đảo chiều', () => {
    component.state = state(ROWS);
    fixture.detectChanges();

    expect(codes()).toEqual(['PRO', 'BASIC', 'ANH']);
    expect(sortOf('revenueVnd')).toBe('descending');
    expect(sortOf('planName')).toBe('none');

    click('activeCompaniesNow');
    expect(codes()).toEqual(['BASIC', 'ANH', 'PRO']);
    expect(sortOf('activeCompaniesNow')).toBe('descending');
    expect(sortOf('revenueVnd')).toBe('none');

    click('activeCompaniesNow');
    expect(codes()).toEqual(['PRO', 'ANH', 'BASIC']);
    expect(sortOf('activeCompaniesNow')).toBe('ascending');

    // Cột tên mở đầu bằng A, so theo tiếng Việt: "Ánh" đứng trước "Chuyên".
    click('planName');
    expect(codes()).toEqual(['ANH', 'PRO', 'BASIC']);
    expect(sortOf('planName')).toBe('ascending');
  });

  it('số tiền và số lượng viết theo vi-VN', () => {
    component.state = state(ROWS);
    fixture.detectChanges();
    const firstRow = fixture.nativeElement.querySelector('tbody tr') as HTMLElement;
    expect(firstRow.textContent?.replace(/\s/g, ' ')).toContain('2.000.000 ₫');
  });

  it('giữ dòng giao dịch chưa gắn gói (planCode null hoặc thiếu), luôn xếp cuối', () => {
    const loose = {planName: 'Giao dịch chưa gắn gói', successfulOrders: 3, revenueVnd: 9000000,
      activeCompaniesNow: 0} as PlanPerformance;
    component.state = state([...ROWS, loose, plan(null as unknown as string, null, 1, 1, 0)]);
    fixture.detectChanges();
    const names = Array.from(fixture.nativeElement.querySelectorAll('tbody tr .plan-name'))
      .map(n => (n as HTMLElement).textContent?.trim());
    expect(names.length).toBe(5);
    expect(names.slice(3)).toEqual(['Giao dịch chưa gắn gói', 'Giao dịch chưa gắn gói']);
    click('planName');
    expect(component.rows.slice(3).every(r => !r.planCode)).toBeTrue();
  });

  it('không có gói nào thì hiện trạng thái rỗng, không vẽ bảng', () => {
    component.state = state([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('dash.plans.empty');
  });
});
