import {
  TASK_TYPES,
  isFillerBreak,
  minutesToTime,
  timeToMinutes,
  uid,
  type ScheduleItem,
  type TaskType,
} from './scheduleEngine';

export interface LongPlanDay {
  date: string;
  schedule: ScheduleItem[];
}

export interface LongPlanDraft {
  summary: string;
  days: LongPlanDay[];
}

function isDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function normalizeLongPlan(raw: unknown): LongPlanDraft {
  if (!raw || typeof raw !== 'object') throw new Error('这次没有把长期计划读清楚');
  const record = raw as { summary?: unknown; days?: unknown };
  const summary = typeof record.summary === 'string' ? record.summary.trim() : '';
  if (!Array.isArray(record.days)) throw new Error('计划里缺了每天的安排');

  const days: LongPlanDay[] = [];
  for (const entry of record.days) {
    if (!entry || typeof entry !== 'object') continue;
    const day = entry as { date?: unknown; items?: unknown };
    const date = String(day.date ?? '');
    if (!isDate(date) || !Array.isArray(day.items)) continue;
    const schedule: ScheduleItem[] = [];
    for (const item of day.items) {
      if (!item || typeof item !== 'object') continue;
      const task = item as { title?: unknown; startTime?: unknown; duration?: unknown; type?: unknown };
      const title = String(task.title ?? '').trim().slice(0, 24);
      if (!title) continue;
      const startText = String(task.startTime ?? '19:00');
      const start = /^\d{1,2}:\d{2}$/.test(startText) ? timeToMinutes(startText) : 19 * 60;
      let duration = Number(task.duration);
      if (!Number.isFinite(duration)) duration = 45;
      duration = Math.max(15, Math.min(120, Math.round(duration)));
      const type = TASK_TYPES.includes(task.type as TaskType) ? (task.type as TaskType) : 'high_energy';
      schedule.push({
        id: uid('long'),
        title,
        startTime: minutesToTime(start),
        endTime: minutesToTime(start + duration),
        duration,
        type,
        isFlexible: type !== 'break',
        done: false,
      });
    }
    if (schedule.length === 0) continue;
    schedule.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    days.push({ date, schedule });
    if (days.length >= 31) break;
  }

  days.sort((a, b) => a.date.localeCompare(b.date));
  if (days.length === 0) throw new Error('还没有能放进日历的日子，要不要再说清楚一点');
  return {
    summary: summary || `排了 ${days.length} 天，看看要不要改。`,
    days,
  };
}

export function describeCalendar(
  plans: Record<string, { schedule: ScheduleItem[] }>,
  today: string,
): string {
  const lines: string[] = [];
  for (const date of Object.keys(plans).filter((value) => value >= today).sort()) {
    const items = plans[date].schedule
      .filter((item) => !isFillerBreak(item))
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    if (items.length === 0) continue;
    lines.push(
      `${date} ${items.map((item) => `${item.startTime}-${item.endTime} ${item.title}`).join('；')}`,
    );
    if (lines.length >= 31) break;
  }
  return lines.join('\n').slice(0, 8000);
}

function normalizeTitle(title: string): string {
  return title
    .replace(/（[^）]*）|\([^)]*\)/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .toLowerCase();
}

function titlesMatch(left: string, right: string): boolean {
  const a = normalizeTitle(left);
  const b = normalizeTitle(right);
  if (!a || !b) return false;
  if (a === b) return true;
  const shorter = Math.min(a.length, b.length);
  return shorter >= 4 && (a.includes(b) || b.includes(a));
}

function findMatch(pool: ScheduleItem[], item: ScheduleItem, claimed: Set<string>): ScheduleItem | undefined {
  const open = pool.filter((other) => !claimed.has(other.id));
  const exact = open.find((other) => normalizeTitle(other.title) === normalizeTitle(item.title));
  if (exact) return exact;
  return open.find((other) => titlesMatch(other.title, item.title));
}

function overlaps(start: number, duration: number, other: ScheduleItem): boolean {
  const otherStart = timeToMinutes(other.startTime);
  return start < otherStart + other.duration && start + duration > otherStart;
}

function settle(items: ScheduleItem[], pinned: Set<string>): ScheduleItem[] {
  const list = items.map((item) => ({ ...item }));
  const pinnedItems = list.filter((item) => pinned.has(item.id)).sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  for (let index = 1; index < pinnedItems.length; index += 1) {
    const previous = pinnedItems[index - 1];
    const current = pinnedItems[index];
    const previousEnd = timeToMinutes(previous.startTime) + previous.duration;
    if (timeToMinutes(current.startTime) < previousEnd) {
      current.startTime = minutesToTime(previousEnd);
      current.endTime = minutesToTime(previousEnd + current.duration);
    }
  }

  const resolved = new Set(pinned);
  const unpinned = list.filter((item) => !pinned.has(item.id)).sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  for (const item of unpinned) {
    let start = timeToMinutes(item.startTime);
    for (let guard = 0; guard < 10; guard += 1) {
      const hit = list.find((other) => other !== item && resolved.has(other.id) && overlaps(start, item.duration, other));
      if (!hit) break;
      const hitStart = timeToMinutes(hit.startTime);
      const before = hitStart - item.duration;
      const fitsBefore =
        before >= 8 * 60 &&
        start < hitStart &&
        !list.some((other) => other !== item && resolved.has(other.id) && overlaps(before, item.duration, other));
      start = fitsBefore ? before : timeToMinutes(hit.startTime) + hit.duration;
    }
    item.startTime = minutesToTime(start);
    item.endTime = minutesToTime(start + item.duration);
    resolved.add(item.id);
  }

  return list.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

/** Update matching calendar blocks in place, and add only titles that are not already there. */
export function mergeDaySchedule(
  existing: ScheduleItem[],
  incoming: ScheduleItem[],
): { schedule: ScheduleItem[]; changed: boolean } {
  const pool = existing.filter((item) => !isFillerBreak(item)).map((item) => ({ ...item }));
  const signature = (items: ScheduleItem[]) =>
    items
      .map((item) => `${item.id}@${item.startTime}-${item.duration}`)
      .sort()
      .join('|');
  const before = signature(pool);
  const claimed = new Set<string>();
  const pinned = new Set<string>();
  const extras: ScheduleItem[] = [];

  const ordered = incoming
    .filter((item) => !isFillerBreak(item))
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  for (const item of ordered) {
    const match = findMatch(pool, item, claimed);
    if (match) {
      claimed.add(match.id);
      const sameTime = match.startTime === item.startTime && match.duration === item.duration;
      match.startTime = item.startTime;
      match.endTime = item.endTime;
      match.duration = item.duration;
      match.type = item.type;
      if (!sameTime) pinned.add(match.id);
    } else {
      const created = { ...item, id: uid('long'), done: false };
      extras.push(created);
      pinned.add(created.id);
    }
  }

  const schedule = settle([...pool, ...extras], pinned);
  return { schedule, changed: before !== signature(schedule) };
}

/** Keep a new block, sliding it later when that clock time is already taken. */
export function fitIntoDay(existing: ScheduleItem[], incoming: ScheduleItem[]): ScheduleItem[] {
  const placed = [...existing];
  const added: ScheduleItem[] = [];
  for (const item of incoming) {
    let start = timeToMinutes(item.startTime);
    for (let guard = 0; guard < 12 && placed.some((other) => overlaps(start, item.duration, other)); guard += 1) {
      const hit = placed.find((other) => overlaps(start, item.duration, other));
      if (!hit) break;
      start = timeToMinutes(hit.startTime) + hit.duration;
    }
    const next = {
      ...item,
      startTime: minutesToTime(start),
      endTime: minutesToTime(start + item.duration),
    };
    placed.push(next);
    added.push(next);
  }
  return added;
}
