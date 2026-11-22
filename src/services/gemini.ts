import { resolveApiBase } from '../api/config';
import { normalizeAiPlan, type PlanDraft } from '../engine/scheduleEngine';

interface PlanResponse {
  greeting?: unknown;
  schedule?: unknown;
  backlog?: unknown;
  error?: string;
  message?: string;
}

export async function planWithApi(args: {
  input: string;
  date: string;
  now: Date;
  bufferMinutes: number;
}): Promise<PlanDraft> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 50000);
  try {
    const response = await fetch(`${resolveApiBase()}/v1/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        input: args.input,
        date: args.date,
        nowIso: args.now.toISOString(),
        bufferMinutes: args.bufferMinutes,
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as PlanResponse;
    if (!response.ok) {
      throw new Error(payload.message || payload.error || '排程服务这次没有接上');
    }
    return normalizeAiPlan(payload, args.bufferMinutes);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('等得有点久，要不要再试一次');
    }
    throw error instanceof Error ? error : new Error('排程服务这次没有接上');
  } finally {
    clearTimeout(timer);
  }
}
