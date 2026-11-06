import {allowedActions} from './post';

describe('allowedActions', () => {

  it('tin đang hiển thị chưa qua xét duyệt vẫn ẩn được', () => {
    expect(allowedActions({moderationStatus: 'NOT_SUBMITTED', publicationHeld: false})).toEqual(['hide']);
    expect(allowedActions({moderationStatus: 'PENDING', publicationHeld: false})).toEqual(['hide']);
    expect(allowedActions({moderationStatus: 'APPROVED', publicationHeld: false})).toEqual(['hide']);
  });

  it('tin đang bị chặn hiển thị thì chỉ gỡ được', () => {
    expect(allowedActions({moderationStatus: 'HIDDEN', publicationHeld: true})).toEqual(['restore']);
    expect(allowedActions({moderationStatus: 'REJECTED', publicationHeld: true})).toEqual(['restore']);
  });

  it('API không trả publicationHeld thì dựa vào trạng thái kiểm duyệt', () => {
    expect(allowedActions({moderationStatus: 'HIDDEN'})).toEqual(['restore']);
    expect(allowedActions({moderationStatus: 'NOT_SUBMITTED'})).toEqual(['hide']);
  });
});
