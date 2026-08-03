import Anthropic from '@anthropic-ai/sdk';
import type { MessageCreateParamsNonStreaming } from '@anthropic-ai/sdk/resources/messages';
import { SpanStatusCode, tracer } from './tracer';

const apiKey = process.env['ANTHROPIC_API_KEY'];
if (!apiKey) throw new Error('ANTHROPIC_API_KEY is required');
const _client = new Anthropic({ apiKey, timeout: 90_000 });

export type LlmCallContext = {
  agentKey: string;
  specId?: string;
  tenantId?: string;
};

export async function callLlm(
  params: MessageCreateParamsNonStreaming,
  ctx: LlmCallContext
): Promise<Anthropic.Message> {
  return tracer.startActiveSpan(`gen_ai.${ctx.agentKey}`, async (span) => {
    // GenAI semantic conventions (OTel spec 1.27+)
    span.setAttributes({
      'gen_ai.system': 'anthropic',
      'gen_ai.operation.name': 'chat',
      'gen_ai.request.model': params.model,
      'gen_ai.request.max_tokens': params.max_tokens ?? 0,
      'crucible.agent_key': ctx.agentKey,
      ...(ctx.specId ? { 'crucible.spec_id': ctx.specId } : {}),
      ...(ctx.tenantId ? { 'crucible.tenant_id': ctx.tenantId } : {}),
    });

    try {
      const response = await _client.messages.create({ ...params, stream: false });

      span.setAttributes({
        'gen_ai.usage.input_tokens': response.usage.input_tokens,
        'gen_ai.usage.output_tokens': response.usage.output_tokens,
        'gen_ai.response.finish_reasons': response.stop_reason ?? '',
      });
      span.setStatus({ code: SpanStatusCode.OK });
      return response;
    } catch (err) {
      span.recordException(err instanceof Error ? err : new Error(String(err)));
      span.setStatus({ code: SpanStatusCode.ERROR, message: String(err) });
      throw err;
    } finally {
      span.end();
    }
  });
}
