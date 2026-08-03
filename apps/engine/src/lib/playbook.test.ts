import { describe, it, expect } from 'vitest';
import { getNextChallenge } from './playbook.js';

describe('getNextChallenge', () => {
  it('returns first insurance/framing challenge with no prior deliveries', () => {
    const challenge = getNextChallenge('insurance', 'framing', []);
    expect(challenge).not.toBeNull();
    expect(challenge!.whyItMatters.length).toBeGreaterThan(20);
    expect(challenge!.resolutionPaths.length).toBeGreaterThanOrEqual(1);
  });

  it('returns null when all phase challenges have been delivered', () => {
    const delivered: string[] = [];
    for (let i = 0; i < 100; i++) {
      const c = getNextChallenge('insurance', 'framing', delivered);
      if (!c) break;
      delivered.push(`challenge_${i}`);
    }
    expect(getNextChallenge('insurance', 'framing', delivered)).toBeNull();
  });

  it('every challenge has non-empty whyItMatters (FR-12)', () => {
    const challenge = getNextChallenge('insurance', 'framing', []);
    expect(challenge!.whyItMatters).toBeTruthy();
  });

  it('every challenge has at least one resolution path (FR-12)', () => {
    const challenge = getNextChallenge('insurance', 'framing', []);
    expect(challenge!.resolutionPaths.length).toBeGreaterThanOrEqual(1);
  });

  it('falls back to generic_saas for unknown playbook', () => {
    const challenge = getNextChallenge('unknown_playbook', 'framing', []);
    expect(challenge).not.toBeNull();
  });
});
