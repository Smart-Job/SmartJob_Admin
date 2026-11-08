// Mốc ngày của bộ lọc: theo giờ địa phương, và "tới" phủ trọn ngày đã chọn.

import {dayEndIso, dayStartIso, isReversedRange} from './dateRange';

describe('dateRange', () => {

  it('mốc bắt đầu là 00:00 giờ địa phương của ngày đó', () => {
    expect(dayStartIso('2026-11-08')).toBe(new Date(2026, 10, 8).toISOString());
  });

  it('mốc kết thúc là 00:00 của ngày hôm sau (backend so bằng <), kể cả qua tháng', () => {
    expect(dayEndIso('2026-11-08')).toBe(new Date(2026, 10, 9).toISOString());
    expect(dayEndIso('2026-12-31')).toBe(new Date(2027, 0, 1).toISOString());
  });

  it('ô trống hoặc chuỗi hỏng thì undefined để bị bỏ khỏi request', () => {
    expect(dayStartIso('')).toBeUndefined();
    expect(dayEndIso(null)).toBeUndefined();
    expect(dayStartIso('08/11/2026')).toBeUndefined();
  });

  it('chỉ báo khoảng ngược khi cả hai đầu đều có', () => {
    expect(isReversedRange('2026-11-09', '2026-11-08')).toBeTrue();
    expect(isReversedRange('2026-11-08', '2026-11-08')).toBeFalse();
    expect(isReversedRange('2026-11-09', '')).toBeFalse();
  });
});
