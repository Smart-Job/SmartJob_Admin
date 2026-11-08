// Mốc ngày của bộ lọc: theo giờ địa phương, và "tới" phủ trọn ngày đã chọn.

import {
  dayEndIso,
  dayStartIso,
  isReversedRange,
  rangeFromIso,
  rangeToExclusiveIso,
  toOffsetIso
} from './dateRange';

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

  it('khoảng kiểu mới viết giờ địa phương kèm múi giờ, cùng Instant với bản UTC', () => {
    const from = rangeFromIso('2026-11-01')!;
    const to = rangeToExclusiveIso('2026-11-08')!;

    expect(from).toMatch(/^2026-11-01T00:00:00[+-]\d{2}:\d{2}$/);
    expect(to).toMatch(/^2026-11-09T00:00:00[+-]\d{2}:\d{2}$/);
    expect(new Date(from).getTime()).toBe(new Date(2026, 10, 1).getTime());
    expect(new Date(to).getTime()).toBe(new Date(2026, 10, 9).getTime());
  });

  it('mốc "tới" loại trừ qua được tháng/năm, ô trống thì undefined', () => {
    expect(rangeToExclusiveIso('2026-12-31')).toMatch(/^2027-01-01T00:00:00/);
    expect(rangeFromIso('')).toBeUndefined();
    expect(rangeToExclusiveIso('31/12/2026')).toBeUndefined();
  });

  it('múi giờ dương/âm có dấu và phút đúng', () => {
    const date = new Date(2026, 10, 1, 9, 5, 7);
    const offset = spyOn(date, 'getTimezoneOffset').and.returnValue(-420);
    expect(toOffsetIso(date)).toBe('2026-11-01T09:05:07+07:00');
    offset.and.returnValue(330);
    expect(toOffsetIso(date)).toBe('2026-11-01T09:05:07-05:30');
  });

  it('chỉ báo khoảng ngược khi cả hai đầu đều có', () => {
    expect(isReversedRange('2026-11-09', '2026-11-08')).toBeTrue();
    expect(isReversedRange('2026-11-08', '2026-11-08')).toBeFalse();
    expect(isReversedRange('2026-11-09', '')).toBeFalse();
  });
});
