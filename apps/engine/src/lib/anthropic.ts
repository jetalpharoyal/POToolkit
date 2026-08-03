import Anthropic from '@anthropic-ai/sdk';

const apiKey = process.env['ANTHROPIC_API_KEY'];
if (!apiKey) {
  console.warn('[anthropic] ANTHROPIC_API_KEY not set — LLM routes will fail at runtime');
}

export const anthropic = new Anthropic({ apiKey: apiKey ?? 'placeholder' });

export const MODELS = {
  challenge: 'claude-sonnet-4-6' as const,
  mechanical: 'claude-haiku-4-5-20251001' as const,
} as const;

export type ModelKey = keyof typeof MODELS;
