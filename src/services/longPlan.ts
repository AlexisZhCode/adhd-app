import { resolveApiBase } from '../api/config';
import { normalizeLongPlan, type LongPlanDraft } from '../engine/longPlan';

export interface LongPlanMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ErrorBody {
  message?: string;
  error?: string;
}

export async function longPlanWithApi(messages: LongPlanMessage[], now: Date, calendar = ''): Promise<LongPlanDraft> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 70000);
  try {
    const response = await fetch(`${resolveApiBase()}/v1/long-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        messages,
        nowIso: now.toISOString(),
        calendar,
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as ErrorBody;
    if (!response.ok) {
      throw new Error(payload.message || payload.error || '长期计划这次没有接上');
    }
    return normalizeLongPlan(payload);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('等得有点久，要不要再试一次');
    }
    throw error instanceof Error ? error : new Error('长期计划这次没有接上');
  } finally {
    clearTimeout(timer);
  }
}
