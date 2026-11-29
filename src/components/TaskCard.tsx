import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import {
  PX_PER_MIN,
  snapDeltaMinutes,
  timeToMinutes,
  type ScheduleItem,
} from '../engine/scheduleEngine';
import { nudge } from '../haptics';
import { asHostRef, cardShadow, type Measurable } from './SoftFrame';
import { colors, fonts, typeMeta } from '../theme';

export function TaskCard({
  item,
  origin,
  isActive,
  isResizing,
  baseDuration,
  minDelta,
  maxDelta,
  minDuration,
  maxDuration,
  onToggle,
  onDragPreview,
  onDragEnd,
  onResizePreview,
  onResizeEnd,
  onSwipe,
  onInteractionStart,
  onInteractionEnd,
}: {
  item: ScheduleItem;
  origin: number;
  isActive: boolean;
  isResizing: boolean;
  baseDuration: number;
  minDelta: number;
  maxDelta: number;
  minDuration: number;
  maxDuration: number;
  onToggle: (id: string) => void;
  onDragPreview: (id: string, delta: number) => void;
  onDragEnd: (id: string, delta: number) => void;
  onResizePreview: (id: string, duration: number) => void;
  onResizeEnd: (id: string, duration: number) => void;
  onSwipe: (id: string, from: { x: number; y: number }) => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
}) {
  const meta = typeMeta[item.type];
  const canDrag = item.type !== 'break' && item.isFlexible;
  const cardRef = useRef<Measurable>(null);
  const dragDelta = useRef(0);
  const resizeValue = useRef(baseDuration);
  const swipeX = useRef(0);
  const dragArmed = useRef(false);
  const resizeArmed = useRef(false);
  const swipeArmed = useRef(false);

  const targetTop = (timeToMinutes(item.startTime) - origin) * PX_PER_MIN;
  const targetHeight = Math.max(36, item.duration * PX_PER_MIN - 4);
  const compact = item.duration <= 20;
  const top = useSharedValue(targetTop);
  const height = useSharedValue(targetHeight);
  const translateY = useSharedValue(0);
  const translateX = useSharedValue(0);
  const heightExtra = useSharedValue(0);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    top.value = isActive ? targetTop : withTiming(targetTop, { duration: 460, easing: Easing.out(Easing.cubic) });
  }, [isActive, targetTop, top]);

  useEffect(() => {
    height.value = isResizing ? targetHeight : withTiming(targetHeight, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [height, isResizing, targetHeight]);

  useEffect(() => {
    opacity.value = item.done ? 0.72 : 1;
  }, [item.done, opacity]);

  const drag = usePanGesture({
    runOnJS: true,
    enabled: canDrag,
    activateAfterLongPress: 260,
    activeOffsetY: [-8, 8],
    failOffsetX: [-28, 28],
    onActivate: () => {
      dragArmed.current = true;
      dragDelta.current = 0;
      scale.value = withTiming(1.03, { duration: 140 });
      onInteractionStart();
      nudge('soft');
    },
    onUpdate: (event) => {
      const minutes = Math.max(minDelta, Math.min(maxDelta, snapDeltaMinutes(event.translationY)));
      const snappedPx = minutes * PX_PER_MIN;
      const clampedY = Math.max(minDelta * PX_PER_MIN, Math.min(maxDelta * PX_PER_MIN, event.translationY));
      translateY.value = clampedY - snappedPx;
      if (minutes !== dragDelta.current) {
        dragDelta.current = minutes;
        onDragPreview(item.id, minutes);
      }
    },
    onFinalize: () => {
      if (!dragArmed.current) return;
      dragArmed.current = false;
      const delta = dragDelta.current;
      dragDelta.current = 0;
      translateY.value = withTiming(0, { duration: 160 });
      scale.value = withTiming(1, { duration: 160 });
      onDragEnd(item.id, delta);
      onInteractionEnd();
    },
  });

  const swipe = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-18, 18],
    failOffsetY: [-14, 14],
    onActivate: () => {
      swipeArmed.current = true;
    },
    onUpdate: (event) => {
      swipeX.current = event.translationX;
      translateX.value = event.translationX < 0 ? event.translationX : event.translationX * 0.15;
    },
    onFinalize: () => {
      if (!swipeArmed.current) return;
      swipeArmed.current = false;
      if (swipeX.current < -92) {
        cardRef.current?.measureInWindow((x, y) => onSwipe(item.id, { x, y }));
        translateX.value = withTiming(-300, { duration: 220 });
        opacity.value = withTiming(0, { duration: 220 });
        nudge('success');
      } else {
        translateX.value = withSpring(0);
      }
      swipeX.current = 0;
    },
  });

  const stretch = usePanGesture({
    runOnJS: true,
    enabled: canDrag,
    activeOffsetY: [-8, 8],
    onActivate: () => {
      resizeArmed.current = true;
      resizeValue.current = baseDuration;
      onInteractionStart();
      nudge('select');
    },
    onUpdate: (event) => {
      const next = Math.max(minDuration, Math.min(maxDuration, baseDuration + snapDeltaMinutes(event.translationY)));
      const extra = next - baseDuration;
      const snappedPx = extra * PX_PER_MIN;
      const minY = (minDuration - baseDuration) * PX_PER_MIN;
      const maxY = (maxDuration - baseDuration) * PX_PER_MIN;
      heightExtra.value = Math.max(minY, Math.min(maxY, event.translationY)) - snappedPx;
      if (next !== resizeValue.current) {
        resizeValue.current = next;
        onResizePreview(item.id, next);
      }
    },
    onFinalize: () => {
      if (!resizeArmed.current) return;
      resizeArmed.current = false;
      const next = resizeValue.current;
      resizeValue.current = baseDuration;
      heightExtra.value = withTiming(0, { duration: 160 });
      onResizeEnd(item.id, next);
      onInteractionEnd();
    },
  });

  const cardGesture = useExclusiveGestures(swipe, drag);
  const animatedStyle = useAnimatedStyle(() => ({
    top: top.value,
    height: height.value + heightExtra.value,
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View
      ref={asHostRef(cardRef)}
      testID={`task-${item.id}`}
      accessibilityLabel={`${item.title} ${item.startTime} 到 ${item.endTime}`}
      style={[styles.card, { backgroundColor: meta.tint, left: 58, right: 14 }, cardShadow, animatedStyle]}
    >
      <GestureDetector gesture={cardGesture}>
        <View style={styles.body}>
          <View style={styles.row}>
            {item.type === 'break' ? (
              <Text style={styles.emoji}>{meta.emoji}</Text>
            ) : (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!item.done }}
                accessibilityLabel={item.done ? `${item.title} 已轻轻完成` : `轻轻完成 ${item.title}`}
                onPress={() => {
                  nudge('select');
                  onToggle(item.id);
                }}
                style={[styles.check, item.done && { backgroundColor: meta.ink, borderColor: meta.ink }]}
              >
                {item.done ? <Text style={styles.checkMark}>✓</Text> : null}
              </Pressable>
            )}
            <View style={styles.copy}>
              <Text style={[styles.title, { color: colors.ink }]} numberOfLines={compact ? 1 : 2}>
                {compact ? `${item.startTime}  ${item.title}` : item.title}
              </Text>
              {compact ? null : (
                <Text style={[styles.meta, { color: meta.ink }]}>
                  {item.startTime}–{item.endTime} · {item.duration} 分钟 · {meta.label}
                  {item.done ? ' · 做到了' : ''}
                </Text>
              )}
            </View>
          </View>
        </View>
      </GestureDetector>
      {canDrag ? (
        <GestureDetector gesture={stretch}>
          <View accessibilityRole="button" style={styles.handleHit} accessibilityLabel="向下拉长这段时间">
            <View style={[styles.handle, { backgroundColor: meta.ink }]} />
          </View>
        </GestureDetector>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    zIndex: 3,
    borderRadius: 22,
    overflow: 'hidden',
  },
  body: { flex: 1, paddingHorizontal: 12, paddingTop: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  emoji: { fontSize: 18, marginTop: 2 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.inkSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkMark: { color: '#FFFBF6', fontSize: 12, fontFamily: fonts.bold },
  copy: { flex: 1 },
  title: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21 },
  meta: { fontFamily: fonts.regular, fontSize: 12, marginTop: 3 },
  handleHit: { height: 22, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 36, height: 4, borderRadius: 4, opacity: 0.45 },
});
