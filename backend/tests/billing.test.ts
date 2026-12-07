import { describe, expect, it } from 'vitest';
import { computeStatus } from '../src/modules/billing/service.js';

const now = Date.parse('2026-12-04T12:00:00Z');
const inDays = (d: number) => new Date(now + d * 86_400_000);

describe('billing status', () => {
  it('is off when billing is disabled', () => {
    expect(computeStatus(false, null, 5, now).status).toBe('off');
  });
  it('is unpaid when never paid', () => {
    expect(computeStatus(true, null, 5, now)).toEqual({ status: 'unpaid', daysLeft: null });
  });
  it('is active with more than the reminder window left', () => {
    expect(computeStatus(true, inDays(20), 5, now)).toEqual({ status: 'active', daysLeft: 20 });
  });
  it('warns within the last 5 days', () => {
    expect(computeStatus(true, inDays(5), 5, now)).toEqual({ status: 'due_soon', daysLeft: 5 });
    expect(computeStatus(true, inDays(0.2), 5, now)).toEqual({ status: 'due_soon', daysLeft: 1 });
  });
  it('locks once the paid period has ended', () => {
    expect(computeStatus(true, inDays(-1), 5, now)).toEqual({ status: 'expired', daysLeft: 0 });
  });
});
