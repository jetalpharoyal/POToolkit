import { describe, it, expect } from 'vitest';
import { validateFR12 } from './challengeEngine.js';

describe('validateFR12 — constructive framing contract', () => {
  it('accepts a valid challenge with all required fields', () => {
    expect(validateFR12({
      challengeText: 'This is a clear and specific challenge about the spec scope.',
      whyItMatters: 'Without this, agents will build to the wrong boundary and the spec fails.',
      resolutionPaths: ['Clarify the scope explicitly', 'Log as assumption with owner and date'],
    })).toBeNull();
  });

  it('rejects empty challengeText', () => {
    const err = validateFR12({ challengeText: '', whyItMatters: 'Why it matters here.', resolutionPaths: ['Option A'] });
    expect(err).toContain('challengeText');
  });

  it('rejects short challengeText (< 20 chars)', () => {
    const err = validateFR12({ challengeText: 'Too short.', whyItMatters: 'Why it matters.', resolutionPaths: ['A'] });
    expect(err).toContain('challengeText');
  });

  it('rejects missing whyItMatters', () => {
    const err = validateFR12({
      challengeText: 'This is a complete and specific challenge text here.',
      whyItMatters: '',
      resolutionPaths: ['Option A'],
    });
    expect(err).toContain('whyItMatters');
  });

  it('rejects whyItMatters that is too short', () => {
    const err = validateFR12({
      challengeText: 'This is a complete and specific challenge text here.',
      whyItMatters: 'Short.',
      resolutionPaths: ['Option A'],
    });
    expect(err).toContain('whyItMatters');
  });

  it('rejects empty resolutionPaths array (FR-12: must have ≥1 path)', () => {
    const err = validateFR12({
      challengeText: 'This is a complete and specific challenge text here.',
      whyItMatters: 'This matters because agents will build to the wrong spec.',
      resolutionPaths: [],
    });
    expect(err).toContain('resolutionPaths');
  });

  it('accepts a challenge with a single resolution path', () => {
    expect(validateFR12({
      challengeText: 'This is a complete and specific challenge text here.',
      whyItMatters: 'This matters because agents will build to the wrong spec.',
      resolutionPaths: ['One resolution path is enough'],
    })).toBeNull();
  });
});
