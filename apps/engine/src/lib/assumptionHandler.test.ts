import { describe, it, expect } from 'vitest';
import { validateDeferral } from './assumptionHandler.js';
import type { ChallengeResponsePayload } from '@crucible/types';

const futureDate = new Date(Date.now() + 7 * 24 * 3_600_000).toISOString();

describe('validateDeferral — BR-006 enforcement', () => {
  it('accepts a valid deferral with owner and future date', () => {
    const result = validateDeferral({
      challengeId: 'c1',
      responseText: 'Deferring this',
      resolutionType: 'defer',
      deferOwner: 'Sarah Chen',
      deferDueDate: futureDate,
    });
    expect(result.valid).toBe(true);
  });

  it('rejects deferral without owner (BR-006)', () => {
    const result = validateDeferral({
      challengeId: 'c1',
      responseText: 'Deferring',
      resolutionType: 'defer',
      deferOwner: '',
      deferDueDate: futureDate,
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain('owner');
  });

  it('rejects deferral without due date (BR-006)', () => {
    const result = validateDeferral({
      challengeId: 'c1',
      responseText: 'Deferring',
      resolutionType: 'defer',
      deferOwner: 'Sarah Chen',
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain('date');
  });

  it('rejects deferral with past due date', () => {
    const result = validateDeferral({
      challengeId: 'c1',
      responseText: 'Deferring',
      resolutionType: 'defer',
      deferOwner: 'Sarah Chen',
      deferDueDate: '2020-01-01T00:00:00Z',
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain('future date');
  });

  it('passes through non-deferral resolution types without validation', () => {
    const result = validateDeferral({
      challengeId: 'c1',
      responseText: 'This is my answer',
      resolutionType: 'answer',
    });
    expect(result.valid).toBe(true);
  });

  it('passes through sme_route resolution type', () => {
    const result = validateDeferral({
      challengeId: 'c1',
      responseText: 'Routing to James',
      resolutionType: 'sme_route',
    });
    expect(result.valid).toBe(true);
  });
});
