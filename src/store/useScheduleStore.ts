import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  addDays,
  formatDate,
  insertTask,
  isFillerBreak,
  moveItemBy,
  planningEarliest,
  removeItem,
  resizeItem,
  uid,
  type PlanDraft,
  type ScheduleItem,
  type TaskType,
} from '../engine/scheduleEngine';
import { mergeDaySchedule, type LongPlanDay } from '../engine/longPlan';

export interface DayPlan {
  date: string;
  greeting: string;
  schedule: ScheduleItem[];
}

export interface BacklogItem {
  id: string;
  title: string;
  createdAt: string;
  sourceDate?: string;
}

interface ScheduleState {
  plans: Record<string, DayPlan>;
  backlog: BacklogItem[];
  bufferMinutes: number;
  selectedDate: string;
  toast: string | null;
  hydrated: boolean;
  setBufferMinutes: (value: number) => void;
  setSelectedDate: (date: string) => void;
  shiftSelected: (days: number) => void;
  goToday: () => void;
  dismissToast: () => void;
  applyPlan: (draft: PlanDraft) => void;
  applyLongPlan: (days: LongPlanDay[]) => void;
  moveTask: (id: string, deltaMinutes: number) => void;
  resizeTask: (id: string, duration: number) => void;
  removeTask: (id: string) => void;
  toggleDone: (id: string) => void;
  quickAdd: (title: string, type: TaskType, duration: number) => void;
  scheduleBacklog: (id: string) => void;
  releaseBacklog: (id: string) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function showToast(message: string, set: (partial: Partial<ScheduleState>) => void) {
  if (toastTimer) clearTimeout(toastTimer);
  set({ toast: message });
  toastTimer = setTimeout(() => set({ toast: null }), 3400);
}

function dayPlan(plans: Record<string, DayPlan>, date: string, greeting = '今天有一件小事就很好。'): DayPlan {
  return plans[date] ?? { date, greeting, schedule: [] };
}

export const useScheduleStore = create<ScheduleState>()(
  persist(
    (set, get) => ({
      plans: {},
      backlog: [],
      bufferMinutes: 20,
      selectedDate: formatDate(new Date()),
      toast: null,
      hydrated: false,
      setBufferMinutes: (value) => set({ bufferMinutes: value }),
      setSelectedDate: (date) => set({ selectedDate: date }),
      shiftSelected: (days) => set({ selectedDate: addDays(get().selectedDate, days) }),
      goToday: () => set({ selectedDate: formatDate(new Date()) }),
      dismissToast: () => set({ toast: null }),
      applyPlan: (draft) => {
        const date = get().selectedDate;
        const incoming: BacklogItem[] = draft.backlog
          .filter((title) => !get().backlog.some((item) => item.title === title))
          .map((title) => ({
            id: uid('pocket'),
            title,
            createdAt: new Date().toISOString(),
            sourceDate: date,
          }));
        set({
          plans: {
            ...get().plans,
            [date]: {
              date,
              greeting: draft.greeting,
              schedule: draft.schedule.filter((item) => !isFillerBreak(item)).map((item) => ({ ...item, done: false })),
            },
          },
          backlog: [...incoming, ...get().backlog],
        });
        showToast(draft.greeting, set);
      },
      applyLongPlan: (days) => {
        const plans = { ...get().plans };
        let written = 0;
        for (const day of days) {
          const existing = plans[day.date]?.schedule ?? [];
          const merged = mergeDaySchedule(existing, day.schedule);
          if (!merged.changed) continue;
          plans[day.date] = {
            date: day.date,
            greeting: plans[day.date]?.greeting || '长期计划里的一天。',
            schedule: merged.schedule.map((item) => ({ ...item, done: item.done ?? false })),
          };
          written += 1;
        }
        if (written === 0) {
          showToast('这些安排已经在这个时间了。', set);
          return;
        }
        const first = days[0]?.date;
        set({
          plans,
          ...(first ? { selectedDate: first } : {}),
        });
        showToast(`月历改好了，动了 ${written} 天。`, set);
      },
      moveTask: (id, deltaMinutes) => {
        const { plans, selectedDate, bufferMinutes } = get();
        const plan = plans[selectedDate];
        if (!plan) return;
        const index = plan.schedule.findIndex((item) => item.id === id);
        const result = moveItemBy(plan.schedule, index, deltaMinutes, bufferMinutes);
        if (result.appliedDelta === 0) return;
        set({ plans: { ...plans, [selectedDate]: { ...plan, schedule: result.schedule } } });
      },
      resizeTask: (id, duration) => {
        const { plans, selectedDate } = get();
        const plan = plans[selectedDate];
        if (!plan) return;
        const index = plan.schedule.findIndex((item) => item.id === id);
        const before = plan.schedule[index];
        if (!before) return;
        const schedule = resizeItem(plan.schedule, index, duration);
        if (schedule[index]?.duration === before.duration) return;
        set({ plans: { ...plans, [selectedDate]: { ...plan, schedule } } });
        if (schedule[index].duration > before.duration) {
          showToast('专注状态很棒！后面的计划已经自动为你延后了。', set);
        }
      },
      removeTask: (id) => {
        const { plans, selectedDate, backlog } = get();
        const plan = plans[selectedDate];
        if (!plan) return;
        const index = plan.schedule.findIndex((item) => item.id === id);
        const item = plan.schedule[index];
        if (!item) return;
        const schedule = removeItem(plan.schedule, index);
        const nextBacklog =
          item.type === 'break'
            ? backlog
            : [{ id: uid('pocket'), title: item.title, createdAt: new Date().toISOString(), sourceDate: selectedDate }, ...backlog];
        set({
          plans: { ...plans, [selectedDate]: { ...plan, schedule } },
          backlog: nextBacklog,
        });
        showToast(item.type === 'break' ? '这段空白帮你收起来了。' : '先放到明日池里，今天轻松一点也很好。', set);
      },
      toggleDone: (id) => {
        const { plans, selectedDate } = get();
        const plan = plans[selectedDate];
        if (!plan) return;
        set({
          plans: {
            ...plans,
            [selectedDate]: {
              ...plan,
              schedule: plan.schedule.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
            },
          },
        });
      },
      quickAdd: (title, type, duration) => {
        const { plans, selectedDate, bufferMinutes } = get();
        const plan = dayPlan(plans, selectedDate);
        const schedule = insertTask(plan.schedule, { title, type, duration }, planningEarliest(selectedDate), bufferMinutes);
        set({ plans: { ...plans, [selectedDate]: { ...plan, schedule } } });
        showToast('放进今天的空档里了。', set);
      },
      scheduleBacklog: (id) => {
        const { backlog, plans, selectedDate, bufferMinutes } = get();
        const item = backlog.find((entry) => entry.id === id);
        if (!item) return;
        const plan = dayPlan(plans, selectedDate);
        const schedule = insertTask(
          plan.schedule,
          { title: item.title, type: 'low_energy', duration: 40 },
          planningEarliest(selectedDate),
          bufferMinutes,
        );
        set({
          plans: { ...plans, [selectedDate]: { ...plan, schedule } },
          backlog: backlog.filter((entry) => entry.id !== id),
        });
        showToast('从明日池捞回来了，放在下一个空档。', set);
      },
      releaseBacklog: (id) => {
        set({ backlog: get().backlog.filter((item) => item.id !== id) });
      },
    }),
    {
      name: 'huanhuan-schedule',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        plans: state.plans,
        backlog: state.backlog,
        bufferMinutes: state.bufferMinutes,
      }),
    },
  ),
);

useScheduleStore.persist.onFinishHydration((state) => {
  const plans = state?.plans ?? {};
  const next: typeof plans = {};
  let changed = false;
  for (const [date, plan] of Object.entries(plans)) {
    const schedule = plan.schedule.filter((item) => !isFillerBreak(item));
    if (schedule.length !== plan.schedule.length) {
      changed = true;
      next[date] = { ...plan, schedule };
    } else {
      next[date] = plan;
    }
  }
  useScheduleStore.setState(changed ? { hydrated: true, plans: next } : { hydrated: true });
});

if (useScheduleStore.persist.hasHydrated()) {
  useScheduleStore.setState({ hydrated: true });
}
