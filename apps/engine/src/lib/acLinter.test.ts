import { describe, it, expect } from 'vitest';
import { quickReject } from './acLinter.js';

describe('AC Linting — fast-path regex (no LLM)', () => {
  it('passes a well-formed Given/When/Then with a numeric threshold', () => {
    expect(quickReject({
      given: 'a valid FNOL submission with all required fields',
      when: 'the submission is received',
      then: 'a synchronous acknowledgement is returned within 30 seconds with a unique case reference',
    })).toBeNull();
  });

  it('rejects "should handle gracefully" (vague language)', () => {
    const err = quickReject({
      given: 'a network timeout occurs',
      when: 'the retry limit is exceeded',
      then: 'the system should handle gracefully',
    });
    expect(err).toContain('vague language');
  });

  it('rejects "works correctly" (vague language)', () => {
    const err = quickReject({
      given: 'a user submits a form',
      when: 'all fields are valid',
      then: 'the form works correctly',
    });
    expect(err).toContain('vague language');
  });

  it('passes AC with specific named state (login page)', () => {
    expect(quickReject({
      given: 'a session expires',
      when: 'the user tries to navigate',
      then: 'the user is redirected to the login page',
    })).toBeNull();
  });

  it('passes AC with boolean outcome (false)', () => {
    expect(quickReject({
      given: 'an assumption has no owner set',
      when: 'the author attempts to defer',
      then: 'the deferral is rejected with error code DEFER_OWNER_REQUIRED and returns false',
    })).toBeNull();
  });

  it('passes AC with explicit HTTP error state (401)', () => {
    expect(quickReject({
      given: 'an invalid JWT cookie',
      when: 'a protected API route is called',
      then: 'the response is 401 Unauthorized with error code UNAUTHORIZED',
    })).toBeNull();
  });

  it('rejects "appropriately" (vague language)', () => {
    const err = quickReject({
      given: 'an error occurs',
      when: 'the system processes the request',
      then: 'the system responds appropriately',
    });
    expect(err).toContain('vague language');
  });

  it('rejects "as expected" (vague language)', () => {
    const err = quickReject({
      given: 'valid input is submitted',
      when: 'the form is processed',
      then: 'the result is displayed as expected',
    });
    expect(err).toContain('vague language');
  });

  it('documents the design contract: linting is the safety net for challenge engine output', () => {
    // If the challenge engine produces a vague AC, linting must catch it
    const vagueAc = { given: 'any input', when: 'processed', then: 'works correctly' };
    expect(quickReject(vagueAc)).not.toBeNull();
  });
});
