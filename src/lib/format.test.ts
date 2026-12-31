import { describe, expect, it } from 'vitest';

import { qty } from './format';

describe('qty', () => {
  it('shows small amounts as typed, never as zero', () => {
    expect(qty(0.125)).toBe('0.125');
    expect(qty(0.004)).toBe('0.004');
    expect(qty(0.0004)).toBe('0.0004');
    expect(qty(12345.678)).toBe('12,345.68');
    expect(qty(1.5)).toBe('1.5');
  });
});
