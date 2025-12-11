import { addWorkingDays, countRemainingWorkingDays, isWorkingDay } from './dates.js';

const toISODate = (date: Date) => date.toISOString().slice(0, 10);

describe('isWorkingDay', () => {
  it('returns false for weekends', () => {
    expect(isWorkingDay(new Date('2024-01-06T00:00:00.000Z'))).toBe(false);
    expect(isWorkingDay(new Date('2024-01-08T00:00:00.000Z'))).toBe(true);
  });

  it('respects configured holidays', () => {
    const holidays = new Set(['2024-02-09']);
    expect(isWorkingDay(new Date('2024-02-09T00:00:00.000Z'), { holidays })).toBe(false);
  });
});

describe('addWorkingDays', () => {
  it('skips weekends when advancing days', () => {
    const start = new Date('2024-01-05T00:00:00.000Z'); // Friday
    const deadline = addWorkingDays(start, 1);
    expect(toISODate(deadline)).toBe('2024-01-08'); // Monday
  });

  it('returns the same date when no days requested', () => {
    const start = new Date('2024-01-09T00:00:00.000Z');
    const deadline = addWorkingDays(start, 0);
    expect(toISODate(deadline)).toBe('2024-01-09');
  });
});

describe('countRemainingWorkingDays', () => {
  it('counts business days between two dates (exclusive end)', () => {
    const start = new Date('2024-01-08T00:00:00.000Z'); // Monday
    const end = new Date('2024-01-15T00:00:00.000Z'); // next Monday
    expect(countRemainingWorkingDays(start, end)).toBe(5);
  });

  it('excludes holidays from the total', () => {
    const start = new Date('2024-01-08T00:00:00.000Z');
    const end = new Date('2024-01-15T00:00:00.000Z');
    const holidays = new Set(['2024-01-10']);
    expect(countRemainingWorkingDays(start, end, { holidays })).toBe(4);
  });

  it('returns zero when the range is empty', () => {
    const start = new Date('2024-01-10T00:00:00.000Z');
    const end = new Date('2024-01-09T00:00:00.000Z');
    expect(countRemainingWorkingDays(start, end)).toBe(0);
  });
});
