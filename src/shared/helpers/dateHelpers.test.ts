import { describe, it, expect, vi, afterEach } from 'vitest';
import { getCurrentMonth, getToday } from './dateHelpers';

describe('current date in the device time zone', () => {
  const originalTz = process.env.TZ;
  afterEach(() => { vi.useRealTimers(); process.env.TZ = originalTz; });

  it('stays in November on the evening of November 30 in Colombia', () => {
    process.env.TZ = 'America/Bogota';
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T01:00:00Z')); // Nov 30, 20:00 in Bogotá
    expect(getCurrentMonth()).toBe('2026-11');
    expect(getToday()).toBe('2026-11-30');
  });
});
