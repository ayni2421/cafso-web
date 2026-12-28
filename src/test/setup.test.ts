// Smoke test — verifies the test infrastructure is wired up correctly.
import { describe, it, expect } from 'vitest';

describe('test infrastructure', () => {
  it('runs in jsdom environment', () => {
    expect(typeof window).toBe('object');
  });

  it('has document available', () => {
    expect(typeof document).toBe('object');
  });
});
