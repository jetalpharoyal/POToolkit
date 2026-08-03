import { randomUUID } from 'node:crypto';
import { anthropic, MODELS } from './anthropic.js';
import { findRelevantExcerpts, type CorpusEntry } from './corpusReader.js';
import type { WsServerMessage } from '@crucible/types';
import { tracer, SpanStatusCode } from './tracer.js';

const THIN_CONTEXT_SIGNAL = '<!-- THIN_CONTEXT -->';

function buildGroundedAssistPrompt(query: string, excerpts: CorpusEntry[]): string {
  if (excerpts.length === 0) {
    return `${THIN_CONTEXT_SIGNAL}
The user asked: "${query}"
No relevant content was found in the tenant corpus. Respond with:
1. An honest statement that you don't have this indexed
2. A brief industry-pattern answer as a fallback (clearly labelled as such)
3. An invitation to correct the answer or add it to the corpus

Format your response in plain prose, starting with: "I don't have [topic] in your context library."`;
  }

  const contextBlocks = excerpts
    .map((e, i) => `[Source ${i + 1}: ${e.fileName} | ${e.freshnessDate.split('T')[0]} | ${e.confidenceLabel} confidence]\n${e.content}`)
    .join('\n\n---\n\n');

  return `Answer the following question using only the provided context.
Always cite your source (file name, freshness date, confidence).
If the context is insufficient, say so explicitly — do not guess.

CONTEXT:
${contextBlocks}

QUESTION: ${query}

Answer in 2–4 sentences. Start with the cited fact, then add context.`;
}

export async function generateGroundedAssist(opts: {
  tenantId: string;
  specId: string;
  query: string;
  corpus: CorpusEntry[];
  send: (msg: WsServerMessage) => void;
}): Promise<{
  assistId: string;
  isThinContext: boolean;
  sources: Array<{ fileName: string; section: string; freshnessDate: string; confidenceLabel: 'high' | 'medium' | 'low' }>;
}> {
  const { query, corpus, send } = opts;
  const assistId = randomUUID();
  const relevantExcerpts = findRelevantExcerpts(corpus, query);
  const isThinContext = relevantExcerpts.length === 0;
  const prompt = buildGroundedAssistPrompt(query, relevantExcerpts);

  let content = '';

  await tracer.startActiveSpan('gen_ai.grounded-assist', async (span) => {
    span.setAttributes({
      'gen_ai.system': 'anthropic',
      'gen_ai.operation.name': 'chat',
      'gen_ai.request.model': MODELS.mechanical,
      'gen_ai.request.max_tokens': 400,
      'crucible.agent_key': 'grounded-assist',
      'crucible.spec_id': opts.specId,
      'crucible.is_thin_context': isThinContext,
    });

    try {
      const stream = await anthropic.messages.stream({
        model: MODELS.mechanical,
        max_tokens: 400,
        messages: [{ role: 'user', content: prompt }],
      });

      for await (const chunk of stream) {
        if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
          content += chunk.delta.text;
        }
      }

      const finalMsg = await stream.finalMessage();
      span.setAttributes({
        'gen_ai.usage.input_tokens': finalMsg.usage.input_tokens,
        'gen_ai.usage.output_tokens': finalMsg.usage.output_tokens,
        'gen_ai.response.finish_reasons': finalMsg.stop_reason ?? '',
      });
      span.setStatus({ code: SpanStatusCode.OK });
    } catch (err) {
      span.recordException(err instanceof Error ? err : new Error(String(err)));
      span.setStatus({ code: SpanStatusCode.ERROR, message: String(err) });
      throw err;
    } finally {
      span.end();
    }
  });

  const cleanContent = content.replace(THIN_CONTEXT_SIGNAL, '').trim();

  const sources = relevantExcerpts.map((e) => ({
    fileName: e.fileName,
    section: e.section,
    freshnessDate: e.freshnessDate,
    confidenceLabel: e.confidenceLabel,
  }));

  send({
    type: 'grounded_assist',
    payload: { assistId, content: cleanContent, isThinContext, sources },
  });

  return { assistId, isThinContext, sources };
}
