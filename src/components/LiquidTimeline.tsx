import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  PX_PER_MIN,
  dragLimits,
  moveItemBy,
  resizeItem,
  resizeLimits,
  timelineBounds,
  type ScheduleItem,
} from '../engine/scheduleEngine';
import { colors, fonts } from '../theme';
import { TaskCard } from './TaskCard';

export function LiquidTimeline({
  schedule,
  bufferMinutes,
  showNow,
  onMove,
  onResize,
  onSwipe,
  onToggle,
  onInteraction,
}: {
  schedule: ScheduleItem[];
  bufferMinutes: number;
  showNow: boolean;
  onMove: (id: string, deltaMinutes: number) => void;
  onResize: (id: string, duration: number) => void;
  onSwipe: (id: string, from: { x: number; y: number }) => void;
  onToggle: (id: string) => void;
  onInteraction: (active: boolean) => void;
}) {
  const [preview, setPreview] = useState<{ id: string; mode: 'move' | 'resize'; delta?: number; duration?: number } | null>(null);
  const shown = shownSchedule(schedule, preview, bufferMinutes);
  const committedBounds = timelineBounds(schedule);
  const liveBounds = timelineBounds(shown);
  const origin = Math.min(committedBounds.origin, liveBounds.origin);
  const end = Math.max(committedBounds.end, liveBounds.end);
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const height = (end - origin) * PX_PER_MIN + 28;
  const hours: number[] = [];
  for (let minute = origin; minute <= end; minute += 60) hours.push(minute);

  return (
    <View style={[styles.track, { height }]}>
      {hours.map((minute) => (
        <View key={minute} pointerEvents="none" style={[styles.hour, { top: (minute - origin) * PX_PER_MIN }]}>
          <Text style={styles.hourText}>{formatHour(minute)}</Text>
          <View style={styles.hourLine} />
        </View>
      ))}
      {showNow && nowMinutes >= origin && nowMinutes <= end ? (
        <View pointerEvents="none" style={[styles.now, { top: (nowMinutes - origin) * PX_PER_MIN }]}>
          <View style={styles.nowDot} />
          <View style={styles.nowLine} />
        </View>
      ) : null}
      {shown.map((item) => {
        const index = schedule.findIndex((entry) => entry.id === item.id);
        const base = schedule[index] ?? item;
        const limits = index >= 0 ? dragLimits(schedule, index, bufferMinutes) : { minDelta: 0, maxDelta: 0 };
        const durationLimits = resizeLimits(base);
        return (
          <TaskCard
            key={item.id}
            item={item}
            origin={origin}
            isActive={preview?.id === item.id && preview.mode === 'move'}
            isResizing={preview?.id === item.id && preview.mode === 'resize'}
            baseDuration={base.duration}
            minDelta={limits.minDelta}
            maxDelta={limits.maxDelta}
            minDuration={durationLimits.min}
            maxDuration={durationLimits.max}
            onToggle={onToggle}
            onDragPreview={(id, delta) => setPreview({ id, mode: 'move', delta })}
            onDragEnd={(id, delta) => {
              setPreview(null);
              if (delta !== 0) onMove(id, delta);
            }}
            onResizePreview={(id, duration) => setPreview({ id, mode: 'resize', duration })}
            onResizeEnd={(id, duration) => {
              setPreview(null);
              onResize(id, duration);
            }}
            onSwipe={onSwipe}
            onInteractionStart={() => onInteraction(true)}
            onInteractionEnd={() => onInteraction(false)}
          />
        );
      })}
    </View>
  );
}

function shownSchedule(
  schedule: ScheduleItem[],
  preview: { id: string; mode: 'move' | 'resize'; delta?: number; duration?: number } | null,
  bufferMinutes: number,
) {
  if (!preview) return schedule;
  const index = schedule.findIndex((item) => item.id === preview.id);
  if (index < 0) return schedule;
  if (preview.mode === 'move') return moveItemBy(schedule, index, preview.delta ?? 0, bufferMinutes).schedule;
  return resizeItem(schedule, index, preview.duration ?? schedule[index].duration);
}

function formatHour(minutes: number) {
  const hour = Math.floor(minutes / 60);
  return `${String(hour).padStart(2, '0')}:00`;
}

const styles = StyleSheet.create({
  track: { marginTop: 8, position: 'relative' },
  hour: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center' },
  hourText: { width: 52, textAlign: 'right', paddingRight: 8, color: colors.inkSoft, fontFamily: fonts.semibold, fontSize: 11 },
  hourLine: { flex: 1, height: 1, backgroundColor: colors.line },
  now: { position: 'absolute', left: 48, right: 8, flexDirection: 'row', alignItems: 'center' },
  nowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.coral },
  nowLine: { flex: 1, height: 1.5, backgroundColor: colors.coral, opacity: 0.7 },
});
