import { describe, expect, it } from 'vitest';
import { withdrawManagerFromSlots } from './use-overview-data';

const zero = `0x${'0'.repeat(64)}` as const;
const current = `0x${'0'.repeat(24)}${'11'.repeat(20)}` as const;
const legacy = `0x${'0'.repeat(24)}${'22'.repeat(20)}` as const;

describe('withdrawManagerFromSlots', () => {
  it('takes the current slot when it is non-zero', () => {
    expect(withdrawManagerFromSlots(current, legacy)).toBe(
      `0x${'11'.repeat(20)}`,
    );
  });

  it('falls back to the legacy slot when the current one is zero', () => {
    expect(withdrawManagerFromSlots(zero, legacy)).toBe(`0x${'22'.repeat(20)}`);
  });

  it('returns null when both slots are zero or empty', () => {
    expect(withdrawManagerFromSlots(zero, zero)).toBeNull();
    expect(withdrawManagerFromSlots('0x', '0x')).toBeNull();
  });

  it('stays undefined while a slot is loading', () => {
    expect(withdrawManagerFromSlots(current, undefined)).toBeUndefined();
  });
});
