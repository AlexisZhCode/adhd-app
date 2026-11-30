import {
  SAMPLE_PROMPT,
  findOverlap,
  isMetaOrNoteClause,
  moveItemBy,
  dailyWindow,
  freeSlots,
  planFromText,
  shapeSpokenPlan,
  removeItem,
  resizeItem,
  timeToMinutes,
} from '../src/engine/scheduleEngine.ts';

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

const morning = new Date(2026, 10, 2, 8, 30);
const plan = planFromText(SAMPLE_PROMPT, { date: '2026-11-02', now: morning, bufferMinutes: 20 });

assert(plan.backlog.includes('看书提取生词'), `backlog was ${plan.backlog.join(' | ')}`);
assert(findOverlap(plan.schedule) == null, findOverlap(plan.schedule) ?? '');
const window = dailyWindow(plan.schedule);
const slots = freeSlots(plan.schedule, window.origin, window.end);
assert(window.origin === 8 * 60 && window.end === 23 * 60, JSON.stringify(window));
assert(slots.length >= 2, `expected free time, got ${slots.length}`);
assert(slots.every((slot) => slot.end > slot.start), 'free slot ran backwards');

const titles = plan.schedule.map((item) => item.title);
assert(titles.includes('喝杯咖啡'), titles.join(' / '));
assert(titles.includes('排查 VaaS 监控大盘 Bug'), titles.join(' / '));
assert(!titles.some((title) => /缓一缓|放空/.test(title)), titles.join(' / '));
assert(titles.includes('地下室爵士舞练习'), titles.join(' / '));
assert(titles.includes('画画 App 线稿覆盖逻辑'), titles.join(' / '));

const bug = plan.schedule.find((item) => item.title.includes('Bug'));
const dance = plan.schedule.find((item) => item.title.includes('爵士'));
const draw = plan.schedule.find((item) => item.title.includes('线稿'));
assert(bug?.startTime === '10:00' && bug.duration === 45 && bug.type === 'high_energy', JSON.stringify(bug));
assert(dance?.startTime === '15:00' && dance.duration === 60 && dance.type === 'physical', JSON.stringify(dance));
assert(draw?.startTime === '19:30' && draw.type === 'creative', JSON.stringify(draw));

const bugIndex = plan.schedule.findIndex((item) => item.id === bug!.id);
const moved = moveItemBy(plan.schedule, bugIndex, 30, 20);
assert(moved.appliedDelta === 30, `delta ${moved.appliedDelta}`);
assert(moved.schedule[bugIndex].startTime === '10:30', moved.schedule[bugIndex].startTime);
assert(moved.schedule.find((item) => item.id === dance!.id)?.startTime === '15:30', 'dance did not ripple');
assert(findOverlap(moved.schedule) == null, findOverlap(moved.schedule) ?? '');

const blocked = moveItemBy(plan.schedule, bugIndex, -30, 20);
assert(blocked.appliedDelta === 0, 'bug slid through the coffee break');

const grown = resizeItem(plan.schedule, bugIndex, 60);
assert(grown[bugIndex].duration === 60 && grown[bugIndex].endTime === '11:00', JSON.stringify(grown[bugIndex]));
assert(grown.find((item) => item.id === dance!.id)?.startTime === '15:15', 'resize did not ripple');

const coffeeIndex = plan.schedule.findIndex((item) => item.title === '喝杯咖啡');
const closed = removeItem(plan.schedule, coffeeIndex);
assert(closed[coffeeIndex].id === bug!.id, 'next card should take the coffee slot index');
assert(timeToMinutes(closed.find((item) => item.id === bug!.id)!.startTime) === timeToMinutes(bug!.startTime) - 30, 'gap did not close');
assert(findOverlap(closed) == null, findOverlap(closed) ?? '');

const afternoon = planFromText(SAMPLE_PROMPT, {
  date: '2026-11-02',
  now: new Date(2026, 10, 2, 14, 0),
  bufferMinutes: 20,
});
assert(findOverlap(afternoon.schedule) == null, findOverlap(afternoon.schedule) ?? '');
assert(afternoon.greeting.includes('挪到'), afternoon.greeting);
const afternoonBug = afternoon.schedule.find((item) => item.title.includes('Bug'));
assert(afternoonBug != null && timeToMinutes(afternoonBug.startTime) >= 14 * 60, JSON.stringify(afternoonBug));

const longFocus = planFromText('上午专心写三小时代码', {
  date: '2026-11-03',
  now: new Date(2026, 10, 3, 8, 0),
  bufferMinutes: 20,
});
const focusBlocks = longFocus.schedule.filter((item) => item.type === 'high_energy');
assert(focusBlocks.length >= 3, `expected split blocks, got ${focusBlocks.map((item) => item.duration).join(',')}`);

const gaze = planFromText('上午喝杯咖啡顺便把 VaaS 监控大盘的那个 Bug 查一下。每两个小时远眺10分钟。', {
  date: '2026-11-02',
  now: new Date(2026, 10, 2, 8, 30),
  bufferMinutes: 20,
});
const looks = gaze.schedule.filter((item) => item.title === '远眺');
assert(looks.length >= 4, `expected repeated 远眺, got ${looks.map((item) => item.startTime).join(',')}`);
assert(looks.every((item) => item.duration === 10), JSON.stringify(looks));
assert(!gaze.schedule.some((item) => /每两个小时/.test(item.title)), gaze.schedule.map((item) => item.title).join(' / '));
assert(findOverlap(gaze.schedule) == null, findOverlap(gaze.schedule) ?? '');

const several = planFromText('远眺一天几次。跳舞！', {
  date: '2026-11-02',
  now: new Date(2026, 10, 2, 15, 7),
  bufferMinutes: 20,
});
const gazeToday = several.schedule.filter((item) => item.title.includes('远眺'));
assert(gazeToday.length >= 3, `expected several 远眺, got ${gazeToday.map((item) => item.startTime).join(',')}`);
assert(several.schedule.some((item) => item.title.includes('跳舞')), several.schedule.map((item) => item.title).join(' / '));
assert(findOverlap(several.schedule) == null, findOverlap(several.schedule) ?? '');

const rescued = shapeSpokenPlan(
  '下午想去地下室练一小时爵士舞。跳舞！远眺一天几次',
  {
    greeting: '现在时间有点晚了。',
    schedule: [
      {
        id: 'task_1',
        title: '远眺放松眼睛',
        startTime: '20:15',
        endTime: '20:25',
        duration: 10,
        type: 'physical',
        isFlexible: true,
      },
    ],
    backlog: ['地下室练一小时爵士舞'],
  },
  { date: '2026-11-30', now: new Date(2026, 10, 30, 15, 7) },
);
assert(rescued.backlog.length === 0, `dance stayed in backlog: ${rescued.backlog.join(' / ')}`);
assert(rescued.schedule.some((item) => /舞/.test(item.title)), rescued.schedule.map((item) => item.title).join(' / '));
assert(rescued.schedule.filter((item) => item.title.includes('远眺')).length >= 3, rescued.schedule.map((item) => `${item.startTime} ${item.title}`).join(' | '));
assert(findOverlap(rescued.schedule) == null, findOverlap(rescued.schedule) ?? '');
assert(focusBlocks.every((item) => item.duration <= 45), 'a focus block ran past 45 minutes');
assert(findOverlap(longFocus.schedule) == null, findOverlap(longFocus.schedule) ?? '');

assert(isMetaOrNoteClause('我的therapist说我每天可以留出一点点时间去和ai情绪反刍'), 'therapist note should be meta');
assert(isMetaOrNoteClause('我需要你帮我定计划：'), 'planning ask should be meta');
assert(!isMetaOrNoteClause('下午去地下室练爵士舞'), 'dance goal should stay');

const messy = planFromText(
  `我需要你帮我定计划：
- 需要学AI
- 找对象
* 我的therapist说我每天可以留出一点点时间去和ai情绪反刍`,
  { date: '2026-11-02', now: morning, bufferMinutes: 20 },
);
assert(
  messy.schedule.every((item) => !/therapist|定计划|情绪反刍/i.test(item.title)),
  `meta leaked into schedule: ${messy.schedule.map((item) => item.title).join(' / ')}`,
);

console.log('schedule engine ok');
console.log(plan.schedule.map((item) => `${item.startTime}-${item.endTime} ${item.title}`).join('\n'));
