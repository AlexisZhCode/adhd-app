export type TaskType =
  | 'high_energy'
  | 'break'
  | 'physical'
  | 'creative'
  | 'low_energy'
  | 'admin'
  | 'social';

export interface ScheduleItem {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  duration: number;
  type: TaskType;
  isFlexible: boolean;
  done?: boolean;
}

export interface PlanDraft {
  greeting: string;
  schedule: ScheduleItem[];
  backlog: string[];
}

export const TASK_TYPES: TaskType[] = [
  'high_energy',
  'break',
  'physical',
  'creative',
  'low_energy',
  'admin',
  'social',
];

export const PX_PER_MIN = 3;
export const SAMPLE_PROMPT =
  '上午喝杯咖啡顺便把 VaaS 监控大盘的那个 Bug 查一下，下午想去地下室练一小时爵士舞，晚上得搭一下画画 App 的线稿覆盖逻辑，中间如果有空就看会儿书摘抄点生词。';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export function formatDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

export function formatDayLabel(iso: string, today = formatDate(new Date())): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const prefix =
    iso === today ? '今天 · ' : iso === addDays(today, 1) ? '明天 · ' : iso === addDays(today, -1) ? '昨天 · ' : '';
  return `${prefix}${month}月${day}日 周${WEEKDAYS[date.getDay()]}`;
}

export function timeToMinutes(value: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return 9 * 60;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(total: number): string {
  const day = 24 * 60;
  const wrapped = ((Math.round(total) % day) + day) % day;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function snapMinutes(value: number, step = 15): number {
  return Math.round(value / step) * step;
}

function alignForward(value: number): number {
  return Math.ceil(value / 15) * 15;
}

export function snapDeltaMinutes(translationY: number): number {
  return Math.round(translationY / PX_PER_MIN / 15) * 15;
}

export function planningEarliest(iso: string, now = new Date()): number {
  if (iso !== formatDate(now)) return 8 * 60;
  const minutes = now.getHours() * 60 + now.getMinutes();
  return Math.min(22 * 60 + 30, Math.max(8 * 60, snapMinutes(minutes + 15)));
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

export function shiftItem(item: ScheduleItem, delta: number): ScheduleItem {
  const start = timeToMinutes(item.startTime) + delta;
  return {
    ...item,
    startTime: minutesToTime(start),
    endTime: minutesToTime(start + item.duration),
  };
}

export function dragLimits(schedule: ScheduleItem[], index: number, bufferMinutes: number) {
  const current = schedule[index];
  const start = timeToMinutes(current.startTime);
  const previous = index > 0 ? schedule[index - 1] : undefined;
  const gap = previous && previous.type !== 'break' && current.type !== 'break' ? bufferMinutes : 0;
  const minStart = previous ? timeToMinutes(previous.endTime) + gap : 7 * 60;
  const maxStart = 23 * 60 + 30 - current.duration;
  return { minDelta: minStart - start, maxDelta: Math.max(0, maxStart - start) };
}

export function moveItemBy(
  schedule: ScheduleItem[],
  index: number,
  deltaMinutes: number,
  bufferMinutes: number,
): { schedule: ScheduleItem[]; appliedDelta: number } {
  if (index < 0 || index >= schedule.length) return { schedule, appliedDelta: 0 };
  const { minDelta, maxDelta } = dragLimits(schedule, index, bufferMinutes);
  const applied = Math.max(minDelta, Math.min(maxDelta, deltaMinutes));
  if (applied === 0) return { schedule, appliedDelta: 0 };
  return {
    schedule: schedule.map((item, itemIndex) => (itemIndex >= index ? shiftItem(item, applied) : item)),
    appliedDelta: applied,
  };
}

export function resizeLimits(item: ScheduleItem) {
  const maxByDay = 23 * 60 + 30 - timeToMinutes(item.startTime);
  return { min: 15, max: Math.max(15, Math.min(180, maxByDay)) };
}

export function resizeItem(schedule: ScheduleItem[], index: number, newDuration: number): ScheduleItem[] {
  const item = schedule[index];
  if (!item) return schedule;
  const limits = resizeLimits(item);
  const duration = Math.max(limits.min, Math.min(limits.max, snapMinutes(newDuration)));
  const delta = duration - item.duration;
  if (delta === 0) return schedule;
  return schedule.map((entry, entryIndex) => {
    if (entryIndex < index) return entry;
    if (entryIndex === index) {
      const start = timeToMinutes(entry.startTime);
      return { ...entry, duration, endTime: minutesToTime(start + duration) };
    }
    return shiftItem(entry, delta);
  });
}

export function removeItem(schedule: ScheduleItem[], index: number): ScheduleItem[] {
  if (index < 0 || index >= schedule.length) return schedule;
  const delta = -schedule[index].duration;
  return schedule
    .filter((_, itemIndex) => itemIndex !== index)
    .map((item, itemIndex) => (itemIndex >= index ? shiftItem(item, delta) : item));
}

export function findOverlap(schedule: ScheduleItem[]): string | null {
  for (let index = 1; index < schedule.length; index += 1) {
    if (timeToMinutes(schedule[index].startTime) < timeToMinutes(schedule[index - 1].endTime)) {
      return `${schedule[index - 1].title} 与 ${schedule[index].title} 叠在一起了`;
    }
  }
  return null;
}

export const DAY_START = 8 * 60;
export const DAY_END = 23 * 60;

/** Full day column so free hours stay visible, widened if a task falls outside 8:00–23:00. */
export function dailyWindow(schedule: ScheduleItem[]): { origin: number; end: number } {
  let origin = DAY_START;
  let end = DAY_END;
  for (const item of schedule) {
    origin = Math.min(origin, Math.floor(timeToMinutes(item.startTime) / 60) * 60);
    end = Math.max(end, Math.ceil(timeToMinutes(item.endTime) / 60) * 60);
  }
  return { origin: Math.max(0, origin), end: Math.min(24 * 60, Math.max(end, origin + 60)) };
}

/** Gaps that are not covered by a task. */
export function freeSlots(
  schedule: ScheduleItem[],
  origin: number,
  end: number,
): Array<{ start: number; end: number }> {
  const sorted = [...schedule].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const slots: Array<{ start: number; end: number }> = [];
  let cursor = origin;
  for (const item of sorted) {
    const start = Math.max(origin, timeToMinutes(item.startTime));
    const itemEnd = Math.min(end, timeToMinutes(item.endTime));
    if (start - cursor >= 10) slots.push({ start: cursor, end: start });
    cursor = Math.max(cursor, itemEnd);
    if (cursor >= end) break;
  }
  if (end - cursor >= 10) slots.push({ start: cursor, end });
  return slots;
}

export function timelineBounds(schedule: ScheduleItem[]): { origin: number; end: number } {
  if (schedule.length === 0) return { origin: 8 * 60, end: 18 * 60 };
  const first = Math.min(...schedule.map((item) => timeToMinutes(item.startTime)));
  const last = Math.max(...schedule.map((item) => timeToMinutes(item.endTime)));
  const origin = Math.max(7 * 60, Math.floor((first - 20) / 60) * 60);
  const end = Math.min(23 * 60, Math.max(origin + 180, Math.ceil((last + 40) / 60) * 60));
  return { origin, end };
}

export function monthGrid(year: number, month: number): Array<{ iso: string } | null> {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ iso: string } | null> = [];
  for (let index = 0; index < offset; index += 1) cells.push(null);
  for (let day = 1; day <= days; day += 1) cells.push({ iso: formatDate(new Date(year, month, day)) });
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function nextId(schedule: ScheduleItem[], prefix: 'task' | 'buffer'): string {
  const used = schedule.map((item) => {
    const match = new RegExp(`^${prefix}_(\\d+)$`).exec(item.id);
    return match ? Number(match[1]) : 0;
  });
  return `${prefix}_${Math.max(0, ...used) + 1}`;
}

export function nextOpenStart(
  schedule: ScheduleItem[],
  earliest: number,
  duration: number,
  bufferMinutes: number,
): number {
  let cursor = snapMinutes(Math.max(earliest, 8 * 60));
  const sorted = [...schedule].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  for (const item of sorted) {
    const start = timeToMinutes(item.startTime);
    const pad = item.type === 'break' ? 0 : bufferMinutes;
    if (cursor + duration + pad <= start) return cursor;
    cursor = snapMinutes(Math.max(cursor, timeToMinutes(item.endTime) + pad));
  }
  return Math.min(cursor, Math.max(8 * 60, 23 * 60 + 30 - duration));
}

export function insertTask(
  schedule: ScheduleItem[],
  draft: { title: string; duration: number; type: TaskType },
  earliest: number,
  bufferMinutes: number,
): ScheduleItem[] {
  const duration = Math.max(15, snapMinutes(draft.duration));
  const start = nextOpenStart(schedule, earliest, duration, bufferMinutes);
  const item: ScheduleItem = {
    id: nextId(schedule, draft.type === 'break' ? 'buffer' : 'task'),
    title: draft.title,
    startTime: minutesToTime(start),
    endTime: minutesToTime(start + duration),
    duration,
    type: draft.type,
    isFlexible: draft.type !== 'break',
  };
  return [...schedule, item].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

type WindowName = 'morning' | 'noon' | 'afternoon' | 'evening' | 'unspecified';

interface DraftItem {
  title: string;
  duration: number;
  type: TaskType;
  prefer: number | null;
  order: number;
}

function parseCnNumber(raw: string): number | null {
  if (/^\d+(?:\.\d+)?$/.test(raw)) return Number(raw);
  const digits: Record<string, number> = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  if (raw === '半') return 0.5;
  if (raw === '十') return 10;
  if (raw.length === 1) return digits[raw] ?? null;
  if (raw.startsWith('十')) return 10 + (digits[raw[1]] ?? 0);
  if (raw.endsWith('十')) return (digits[raw[0]] ?? 0) * 10;
  if (raw.includes('十')) {
    const [tens, ones] = raw.split('十');
    return (digits[tens] ?? 1) * 10 + (digits[ones] ?? 0);
  }
  return null;
}

function parseDuration(text: string): number | null {
  if (/一个半小时|一个半钟头|1\.5\s*小时/.test(text)) return 90;
  if (/半小时|半个小时/.test(text)) return 30;
  if (/\ban\s+hour\b|\bone\s+hour\b/i.test(text)) return 60;
  const hours = text.match(/([一二两三四五六七八九十\d]+(?:\.\d+)?)\s*个?\s*小时/);
  if (hours) {
    const value = parseCnNumber(hours[1]);
    if (value) return Math.round(value * 60);
  }
  const englishHours = text.match(/(\d+(?:\.\d+)?)\s*hours?/i);
  if (englishHours) return Math.round(Number(englishHours[1]) * 60);
  const minutes = text.match(/([一二两三四五六七八九十\d]+)\s*分钟|(\d+)\s*min/i);
  if (minutes) return parseCnNumber(minutes[1] || minutes[2]) ?? null;
  if (/一会儿|一会|会儿|一下下/.test(text)) return 20;
  return null;
}

function detectWindow(text: string): WindowName {
  if (/清晨|早上|上午|\bmorning\b/i.test(text)) return 'morning';
  if (/中午|午饭|\bnoon\b/i.test(text)) return 'noon';
  if (/下午|\bafternoon\b/i.test(text)) return 'afternoon';
  if (/傍晚|晚上|夜里|夜晚|\bevening\b|\btonight\b/i.test(text)) return 'evening';
  return 'unspecified';
}

function explicitMinutes(text: string): number | null {
  const clock = text.match(/(\d{1,2})[:：](\d{2})/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const spoken = text.match(/(凌晨|早上|上午|中午|下午|晚上)?\s*([零一二两三四五六七八九十\d]{1,3})\s*点(半)?/);
  if (!spoken) return null;
  let hour = parseCnNumber(spoken[2]);
  if (hour == null) return null;
  const period = spoken[1];
  if ((period === '下午' || period === '晚上' || period === '傍晚') && hour < 12) hour += 12;
  if (period === '中午' && hour < 11) hour += 12;
  return hour * 60 + (spoken[3] ? 30 : 0);
}

function inferType(text: string): TaskType {
  const work = /bug|代码|编程|开发|调试|监控|工作|会议|报告|学习|复习|作业|项目|排错|debug|code/i.test(text);
  const physical = /舞|跑|健身|瑜伽|游泳|运动|拉伸|散步|dance|jazz|yoga|gym|\brun\b/i.test(text);
  const creative = /画|素描|线稿|设计|写作|作曲|创作|钢琴|draw|sketch|paint|design/i.test(text);
  const social = /朋友|见面|聚餐|打电话|聊天|约会|friend|coffee chat/i.test(text);
  const admin = /邮件|整理|账单|报销|预约|表格|email|inbox/i.test(text);
  const reading = /书|阅读|播客|生词|摘抄|小说|\bread\b|vocab/i.test(text);
  const rest = /咖啡|茶|休息|发呆|放空|午睡|吃饭|午饭|晚饭|早餐|喝杯|coffee|tea|lunch|dinner|snack/i.test(text);
  if (work) return 'high_energy';
  if (physical) return 'physical';
  if (creative) return 'creative';
  if (social) return 'social';
  if (admin) return 'admin';
  if (reading) return 'low_energy';
  if (rest) return 'break';
  return 'admin';
}

function specificTitle(text: string): string | null {
  if (/vaas/i.test(text) || (/监控|大盘/.test(text) && /bug/i.test(text))) return '排查 VaaS 监控大盘 Bug';
  if (/爵士/.test(text) || (/jazz/i.test(text) && /舞|dance/i.test(text))) {
    return /地下室|basement/i.test(text) ? '地下室爵士舞练习' : '爵士舞练习';
  }
  if (/线稿/.test(text) || (/画画/.test(text) && /app/i.test(text))) return '画画 App 线稿覆盖逻辑';
  if (/咖啡|coffee/i.test(text) && !/bug|代码|code|监控/i.test(text)) return '喝杯咖啡';
  if (/伯爵茶/.test(text)) return '喝杯伯爵茶';
  if (/生词|摘抄|vocab/i.test(text)) return '看书提取生词';
  return null;
}

export function tidyTitle(text: string): string {
  const specific = specificTitle(text);
  if (specific) return specific;
  const cleaned = text
    .replace(/[。！？!?]/g, '')
    .replace(
      /^(?:然后|接着|再|并且|而且|顺便|中间|如果有空就|如果有空|有空就|有空的话|我想|想要|想去|要去|得去|得|需要|去|把|将|帮我|请)\s*/g,
      '',
    )
    .replace(/(?:一下|一会儿|一会)$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || text.trim()).slice(0, 32);
}

function timesCount(raw: string): number | null {
  if (raw === '几' || raw === '好几' || raw === '多') return 3;
  return parseCnNumber(raw);
}

function parseTimesToday(text: string): { title: string; duration: number; times: number } | null {
  const cleaned = text.trim().replace(/[。！!？?]+$/g, '');
  const lead = cleaned.match(/^(.{1,8}?)一天([一二两三四五六七八九十\d几多]+)次(?:([一二两三四五六七八九十\d]+)分钟)?$/);
  const trail = cleaned.match(/^一天([一二两三四五六七八九十\d几多]+)次(.{1,8}?)(?:([一二两三四五六七八九十\d]+)分钟)?$/);
  const match = lead ?? trail;
  if (!match) return null;
  const title = (lead ? match[1] : match[2]).replace(/^(?:就|去|要|把|将|想)\s*/, '').trim();
  const times = timesCount(lead ? match[2] : match[1]);
  const minutes = match[3] ? parseCnNumber(match[3]) : 10;
  if (!title || times == null || times <= 0 || minutes == null || minutes <= 0) return null;
  return {
    title: title.slice(0, 12),
    duration: Math.max(10, Math.min(30, Math.round(minutes))),
    times: Math.min(6, Math.round(times)),
  };
}

function emphasizedTokens(text: string): string[] {
  const tokens: string[] = [];
  for (const match of text.matchAll(/([\u4e00-\u9fffA-Za-z]{1,8})[！!]/g)) {
    const token = match[1].replace(/^(?:就|去|要|把|将|想)/, '').trim();
    if (token) tokens.push(token);
  }
  return tokens;
}

function mentions(token: string, title: string): boolean {
  if (title.includes(token)) return true;
  return token.length >= 2 && title.includes(token.slice(-1));
}

function parseRepeatingHabit(text: string): { title: string; duration: number; every: number } | null {
  const match = text.trim().match(
    /每(?:隔)?\s*([一二两三四五六七八九十\d]+)\s*个?\s*(?:小时|钟头)\s*(.{1,12}?)\s*([一二两三四五六七八九十\d]+)\s*分钟/,
  );
  if (!match) return null;
  const hours = parseCnNumber(match[1]);
  const minutes = parseCnNumber(match[3]);
  const title = match[2].replace(/^(?:就|去|要|把|将)\s*/, '').trim();
  if (hours == null || hours <= 0 || minutes == null || minutes <= 0 || title.length < 1) return null;
  return {
    title: title.slice(0, 12),
    duration: Math.max(10, Math.min(30, Math.round(minutes))),
    every: Math.round(hours * 60),
  };
}

function firstOpen(schedule: ScheduleItem[], start: number, duration: number, latest: number): number | null {
  let at = alignForward(start);
  const sorted = [...schedule].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  for (const item of sorted) {
    const itemStart = timeToMinutes(item.startTime);
    const itemEnd = timeToMinutes(item.endTime);
    if (at + duration <= itemStart) break;
    if (at < itemEnd) at = alignForward(itemEnd);
  }
  if (at + duration > 23 * 60 || at > latest) return null;
  return at;
}

/** Expand “every N hours, do X for M minutes” into short blocks. */
export function withRepeatingHabits(
  text: string,
  schedule: ScheduleItem[],
  options: { date: string; now?: Date },
): ScheduleItem[] {
  const habits = splitClauses(text)
    .map(parseRepeatingHabit)
    .filter((habit): habit is NonNullable<typeof habit> => habit != null)
    .filter((habit, index, all) => all.findIndex((other) => other.title === habit.title && other.every === habit.every) === index);
  if (habits.length === 0) return schedule;

  let next = schedule.filter(
    (item) => !habits.some((habit) => item.title.includes(habit.title) && /每(?:隔)?/.test(item.title) && item.duration >= habit.every / 2),
  );
  const earliest = planningEarliest(options.date, options.now);
  for (const habit of habits) {
    for (let target = Math.ceil(earliest / habit.every) * habit.every; target <= 22 * 60; target += habit.every) {
      const already = next.some(
        (item) => item.title.includes(habit.title) && Math.abs(timeToMinutes(item.startTime) - target) <= habit.every / 2,
      );
      if (already) continue;
      const at = firstOpen(next, Math.max(target, earliest), habit.duration, target + 75);
      if (at == null) continue;
      next.push({
        id: `tmp_habit_${next.length}`,
        title: habit.title,
        startTime: minutesToTime(at),
        endTime: minutesToTime(at + habit.duration),
        duration: habit.duration,
        type: 'low_energy',
        isFlexible: true,
      });
    }
  }
  return next.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

/** Repeat “几次”, and put an insisted-on activity back on today if it still fits. */
export function shapeSpokenPlan(
  text: string,
  plan: PlanDraft,
  options: { date: string; now?: Date },
): PlanDraft {
  let schedule = withRepeatingHabits(text, plan.schedule, options);
  const backlog = [...plan.backlog];
  const earliest = planningEarliest(options.date, options.now);
  const dayEnd = 22 * 60;
  const repeats = splitClauses(text)
    .map(parseTimesToday)
    .filter((habit): habit is NonNullable<typeof habit> => habit != null)
    .filter((habit, index, all) => all.findIndex((other) => other.title === habit.title) === index);

  for (const habit of repeats) {
    const have = schedule.filter((item) => item.title.includes(habit.title)).length;
    for (let index = have; index < habit.times; index += 1) {
      const target = earliest + Math.round(((dayEnd - earliest) * (index + 1)) / (habit.times + 1));
      const at = firstOpen(schedule, Math.max(target, earliest), habit.duration, Math.min(dayEnd, target + 90));
      if (at == null) continue;
      schedule.push({
        id: `tmp_times_${schedule.length}`,
        title: habit.title,
        startTime: minutesToTime(at),
        endTime: minutesToTime(at + habit.duration),
        duration: habit.duration,
        type: inferType(habit.title),
        isFlexible: true,
      });
    }
  }

  for (const token of emphasizedTokens(text)) {
    if (schedule.some((item) => mentions(token, item.title))) continue;
    const index = backlog.findIndex((item) => mentions(token, item));
    if (index < 0) continue;
    const raw = backlog[index];
    const type = inferType(raw);
    const duration = defaultDuration(raw, type);
    const at = firstOpen(schedule, earliest, duration, dayEnd);
    if (at == null) continue;
    backlog.splice(index, 1);
    schedule.push({
      id: `tmp_emphasis_${schedule.length}`,
      title: tidyTitle(raw).slice(0, 18),
      startTime: minutesToTime(at),
      endTime: minutesToTime(at + duration),
      duration,
      type,
      isFlexible: type !== 'break',
    });
  }

  return {
    ...plan,
    backlog,
    schedule: assignIds(schedule.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))),
  };
}

function isBacklogClause(text: string): boolean {
  return /如果有空|有空就|有空的话|有余力|精力不够|来不及就算|心情允许|天气允许|if i have (the )?time|if there's time|maybe later/i.test(
    text,
  );
}

/** Skip planner instructions, raw constraints, and therapist notes used as context only. */
export function isMetaOrNoteClause(text: string): boolean {
  const value = text.trim();
  if (!value) return true;
  if (/^[-*•]\s*$/.test(value)) return true;
  if (
    /帮我定计划|按照以上|我需要你|用户原话|来帮我规划|完成这些事情|以下list|以下 list|list和note|以及note/i.test(
      value,
    )
  ) {
    return true;
  }
  if (/^我现在$|^我现在需要|^我现在又没有|^实话实说/i.test(value)) return true;
  if (/therapist|治疗师|情绪反刍|骂我前任/i.test(value)) return true;
  if (/最晚\s*\d+\s*点|按时吃|三顿饭|没有孩子|没有overwhelming|不开心地浪费时间|都浪费了/i.test(value)) {
    return true;
  }
  if (/从而达到|目的$|大多数时间都在|工作不需要我每天/i.test(value)) return true;
  return false;
}

function preferredStart(text: string, type: TaskType): number | null {
  const explicit = explicitMinutes(text);
  if (explicit != null) return snapMinutes(explicit);
  const window = detectWindow(text);
  const anchors: Record<Exclude<WindowName, 'unspecified'>, number> = {
    morning: 10 * 60,
    noon: 12 * 60 + 30,
    afternoon: 15 * 60,
    evening: 19 * 60 + 30,
  };
  if (window !== 'unspecified') {
    return type === 'break' ? anchors[window] - 30 : anchors[window];
  }
  if (type === 'physical') return 15 * 60;
  if (type === 'creative') return 19 * 60 + 30;
  if (type === 'high_energy') return 10 * 60;
  if (type === 'low_energy') return 21 * 60;
  if (type === 'social') return 18 * 60 + 30;
  if (type === 'break') return null;
  return 14 * 60;
}

function defaultDuration(text: string, type: TaskType): number {
  const parsed = parseDuration(text);
  if (parsed) return Math.max(15, Math.min(180, snapMinutes(parsed)));
  if (type === 'break') return /饭|午餐|晚餐|早餐|lunch|dinner/i.test(text) ? 45 : 30;
  if (type === 'high_energy') return 45;
  if (type === 'creative' || type === 'physical') return 60;
  if (type === 'low_energy') return 30;
  return 45;
}

function splitClauses(text: string): string[] {
  return text
    .split(/[，。；！？\n]|[.!?;]\s+|\bthen\b|然后|接着|(?:^|\n)\s*[-*•]\s+/gi)
    .map((clause) => clause.replace(/^[-*•]\s+/, '').trim())
    .filter((clause) => clause.length > 1 && !isMetaOrNoteClause(clause));
}

function withWindow(parent: string, part: string): string {
  if (detectWindow(part) !== 'unspecified' || explicitMinutes(part) != null) return part;
  const window = detectWindow(parent);
  if (window === 'unspecified') return part;
  const label = { morning: '上午', noon: '中午', afternoon: '下午', evening: '晚上' }[window];
  return `${label}${part}`;
}

const FILLER_BREAK =
  /^(?:缓一缓|放空(?:一会儿|一会|一下)?(?:[/／].*)?|休息(?:一下|一会儿|一会)?|喘口气|喘一喘|发呆(?:一会儿|一会)?|缓冲|歇(?:一会儿|一会)|空白)$/;

/** Auto-inserted rest cards. Real tasks the user named (meals, coffee) stay. */
export function isFillerBreak(item: { type: string; title: string }): boolean {
  if (item.type !== 'break') return false;
  return FILLER_BREAK.test(item.title.replace(/\s+/g, ''));
}

function assignIds(items: ScheduleItem[]): ScheduleItem[] {
  let tasks = 0;
  let buffers = 0;
  return items.map((item) => {
    if (item.type === 'break') {
      buffers += 1;
      return { ...item, id: `buffer_${buffers}` };
    }
    tasks += 1;
    return { ...item, id: `task_${tasks}` };
  });
}

export function planFromText(
  text: string,
  options: { date: string; now?: Date; bufferMinutes?: number },
): PlanDraft {
  const bufferMinutes = Math.max(15, Math.min(30, options.bufferMinutes ?? 20));
  const now = options.now ?? new Date();
  const earliest = planningEarliest(options.date, now);
  const backlog: string[] = [];
  const drafts: DraftItem[] = [];
  let order = 0;

  for (const clause of splitClauses(text)) {
    if (parseRepeatingHabit(clause) || parseTimesToday(clause)) continue;
    if (isBacklogClause(clause)) {
      backlog.push(tidyTitle(clause));
      continue;
    }
    const parts = clause
      .split(/顺便|同时|以及/)
      .map((part) => part.trim())
      .filter(Boolean);
    const pieces = parts.length > 0 ? parts : [clause];
    for (const piece of pieces) {
      const shaped = withWindow(clause, piece);
      const type = inferType(shaped);
      drafts.push({
        title: tidyTitle(shaped),
        duration: defaultDuration(shaped, type),
        type,
        prefer: preferredStart(shaped, type),
        order,
      });
      order += 1;
    }
  }

  const sorted = [...drafts].sort((a, b) => {
    if (a.prefer == null && b.prefer == null) return a.order - b.order;
    if (a.prefer == null) return 1;
    if (b.prefer == null) return -1;
    return a.prefer - b.prefer || a.order - b.order;
  });

  const placed: ScheduleItem[] = [];
  let shifted = false;

  const place = (draft: DraftItem, prefer: number | null) => {
    const last = placed[placed.length - 1];
    const lastEnd = last ? timeToMinutes(last.endTime) : earliest;
    let desired = prefer == null ? lastEnd : Math.max(prefer, earliest);

    if (last && draft.type !== 'break' && last.type !== 'break' && desired - lastEnd < bufferMinutes) {
      desired = lastEnd + bufferMinutes;
    }

    const guard = placed[placed.length - 1];
    if (guard && desired < timeToMinutes(guard.endTime)) desired = timeToMinutes(guard.endTime);
    if (draft.type !== 'break' && desired >= 22 * 60 + 15) {
      backlog.push(`${draft.title}（今天来不及，先放着）`);
      return;
    }

    desired = alignForward(desired);
    const guardEnd = placed.length ? timeToMinutes(placed[placed.length - 1].endTime) : desired;
    if (desired < guardEnd) desired = alignForward(guardEnd);
    if (prefer != null && desired > prefer + 10 && earliest > prefer) shifted = true;

    const chunks: Array<{ title: string; duration: number }> = [];
    if (draft.type === 'high_energy' && draft.duration >= 90) {
      let remaining = draft.duration;
      while (remaining > 0) {
        const take = Math.min(45, remaining);
        chunks.push({ title: chunks.length === 0 ? draft.title : `${draft.title}（续）`, duration: take });
        remaining -= take;
        if (chunks.length >= 6) break;
      }
    } else {
      chunks.push({ title: draft.title, duration: draft.duration });
    }

    chunks.forEach((chunk, chunkIndex) => {
      if (chunkIndex > 0) {
        const end = timeToMinutes(placed[placed.length - 1].endTime);
        desired = end + bufferMinutes;
      }
      placed.push({
        id: `tmp_${placed.length}`,
        title: chunk.title,
        startTime: minutesToTime(desired),
        endTime: minutesToTime(desired + chunk.duration),
        duration: chunk.duration,
        type: draft.type,
        isFlexible: draft.type !== 'break',
      });
    });
  };

  for (const draft of sorted) {
    if (draft.type === 'high_energy' && draft.duration >= 90) {
      let remaining = draft.duration;
      let chunkIndex = 0;
      while (remaining > 0 && chunkIndex < 6) {
        const take = Math.min(45, remaining);
        place(
          { ...draft, title: chunkIndex === 0 ? draft.title : `${draft.title}（续）`, duration: take },
          chunkIndex === 0 ? draft.prefer : null,
        );
        remaining -= take;
        chunkIndex += 1;
      }
    } else {
      place(draft, draft.prefer);
    }
  }

  const schedule = assignIds(placed.filter((item) => !isFillerBreak(item)));
  let greeting = '排好了。';
  if (shifted) greeting = '来不及的挪到后面了。';
  else if (schedule.length === 0 && backlog.length > 0) greeting = '这些先放进明日池。';
  else if (schedule.length === 0) greeting = '说一下今天要做的事。';

  return shapeSpokenPlan(text, { greeting, schedule, backlog }, options);
}

export function normalizeAiPlan(raw: unknown, bufferMinutes: number): PlanDraft {
  if (!raw || typeof raw !== 'object') throw new Error('这次没有把日程读清楚');
  const record = raw as { greeting?: unknown; schedule?: unknown; backlog?: unknown };
  const greeting = typeof record.greeting === 'string' && record.greeting.trim()
    ? record.greeting.trim().slice(0, 80)
    : '帮你把今天轻轻排好了。';
  const backlog = Array.isArray(record.backlog)
    ? record.backlog
        .map((item) => String(item).trim())
        .filter((item) => item && !isMetaOrNoteClause(item))
        .map((item) => item.slice(0, 40))
    : [];
  if (!Array.isArray(record.schedule)) throw new Error('日程格式缺了一块，要不要再说一遍');

  const draft: ScheduleItem[] = [];
  for (const entry of record.schedule) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const title = String(item.title ?? '').trim();
    if (!title || isMetaOrNoteClause(title)) continue;
    const type = TASK_TYPES.includes(item.type as TaskType) ? (item.type as TaskType) : 'admin';
    const startText = String(item.startTime ?? '09:00');
    const start = snapMinutes(timeToMinutes(/^\d{1,2}:\d{2}$/.test(startText) ? startText : '09:00'));
    let duration = Number(item.duration);
    if (!Number.isFinite(duration) || duration <= 0) {
      const endText = String(item.endTime ?? '');
      duration = /^\d{1,2}:\d{2}$/.test(endText) ? timeToMinutes(endText) - start : 45;
    }
    duration = Math.round(duration);
    if (!Number.isFinite(duration) || duration < 10) duration = 10;
    if (duration > 180) duration = 180;
    if (duration >= 15) duration = Math.max(15, snapMinutes(duration));
    draft.push({
      id: String(item.id ?? ''),
      title: title.slice(0, 28),
      startTime: minutesToTime(start),
      endTime: minutesToTime(start + duration),
      duration,
      type,
      isFlexible: type !== 'break' && item.isFlexible !== false,
    });
  }

  const tasks = draft.filter((item) => !isFillerBreak(item));
  tasks.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const spaced: ScheduleItem[] = [];
  for (const item of tasks) {
    const last = spaced[spaced.length - 1];
    let start = timeToMinutes(item.startTime);
    if (last && last.type !== 'break' && item.type !== 'break') {
      const lastEnd = timeToMinutes(last.endTime);
      if (start - lastEnd < bufferMinutes) start = lastEnd + bufferMinutes;
    } else if (last && start < timeToMinutes(last.endTime)) {
      start = timeToMinutes(last.endTime);
    }
    spaced.push({
      ...item,
      startTime: minutesToTime(start),
      endTime: minutesToTime(start + item.duration),
    });
  }

  return { greeting, schedule: assignIds(spaced), backlog };
}

export function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error('模型没有返回可读取的日程');
  }
}

export const SYSTEM_PROMPT = `你是一个带有同理心的 ADHD 日程规划助手。用户会丢来目标、约束、抱怨和治疗师备注的混合文本。你的工作是提炼成「今天真正可执行」的时间轴，不是把每一行原样贴进日程。

语气柔软，不说教，不出现“失败”“未完成”“你应该”。

先在心里给每句话分类，再排程：
A. 指令/元话语：例如“帮我定计划”“按照以上 list”“我需要你”“我现在”。绝不进入 schedule 或 backlog。
B. 约束/边界：例如最晚 12 点睡、最晚 8 点起、按时三餐、天气允许才出门。用来塑造作息与锚点，不要把约束原文当成任务标题。
C. 目标/愿望：学 AI、dating app、跳舞录像、看书/YouTube 英语、高效工作等。提炼成短的可执行标题。
D. 情境说明：工作其实不满 7.5 小时、容易什么都不做。用来控制工作块数量，不要变成任务。
E. 治疗师例外/情绪备注：最多一个可选短块，或放 backlog；绝不要把 therapist 原话当任务标题。

排程规则：
1. 先排生活锚点：起床、三餐、睡眠边界。
2. 工作日默认 2–4 个高专注工作块（每块 ≤45 分钟），不要用抱怨原文当标题。
3. 每天从目标里挑几件真正推进的事（通常 4–7 个行动块），其余放 backlog。
4. 任务之间留 15–30 分钟空档，空档不要写成 schedule 条目。禁止「缓一缓」「放空一会儿」这类占位卡片。只有用户明确要做的事（吃饭、喝咖啡、午睡）才能是 type=break。
5. “如果有空”“心情允许”“天气允许”这类弹性事项：可排一个短块，否则放 backlog。
6. 用户说的重复短习惯（每隔若干小时做一件若干分钟的事）要按那个间隔拆成多次短任务，从现在之后排到 22:00。标题用那件事本身，时长用用户说的分钟数。不要并成一个长任务，也不要丢掉。这些短任务不算进 4–7 个行动块。
7. 「一天几次」「多几次」表示在今天剩下的时间里重复几次，均匀排到 22:00 之前。「几」按 3 次。不要只排一次。
8. 用户用「！」强调的事，只要 22:00 前还排得下，必须放进 schedule，不要放 backlog。
9. 不要因为已经是下午或晚上就只留一件轻松的事。今天还来得及的活动照常排上。只有那个时段已经过去、挪到后面也做不了的，才放 backlog。
10. 不要把开始时间排到“现在”之前。
11. 标题要短、可执行，尽量 ≤18 字。禁止粘贴整句 note / bullet 原文。
12. greeting 只用一句中文，不超过 42 个字。
13. 只输出一个合法 JSON 对象，不要 Markdown，不要解释。

JSON 结构：
{
  "greeting": "今天先保住吃饭睡觉，再轻轻推进几件你在意的事。",
  "schedule": [
    {
      "id": "task_1",
      "title": "起床开窗",
      "startTime": "08:00",
      "endTime": "08:20",
      "duration": 20,
      "type": "admin",
      "isFlexible": true
    }
  ],
  "backlog": ["刷 dating app（心情允许时）"]
}

type 只能是 high_energy、break、physical、creative、low_energy、admin、social。
时间用 24 小时制 HH:mm。duration 单位是分钟，并且等于 endTime 减 startTime。
break 的 isFlexible 必须是 false，其他任务为 true。`;

export function buildUserPrompt(input: string, date: string, now: Date, bufferMinutes: number): string {
  const clock = minutesToTime(now.getHours() * 60 + now.getMinutes());
  return `今天的日期是 ${formatDayLabel(date, formatDate(now))}（${date}）。现在当地时间 ${clock}。
请把下面这段话排进 ${date} 这一天。任务之间留大约 ${bufferMinutes} 分钟空档，不要把空档写成「缓一缓」或「放空一会儿」。
如果用户说每隔一段时间做一件短事，或说一天要做几次，按次数拆开，不要只排一次。用户用「！」强调的事，今天还来得及就排上，不要放进 backlog。
如果某个时段已经过去，不要把它排在现在之前。

重要：这是目标/约束/备注的混合文本。请先分类再排程；不要把指令、抱怨或治疗师原话直接写成任务标题。

用户原话：
${input}`;
}
