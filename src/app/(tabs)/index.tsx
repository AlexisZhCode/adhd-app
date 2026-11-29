import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlightDot } from '../../components/FlightDot';
import { LiquidTimeline } from '../../components/LiquidTimeline';
import { PillButton } from '../../components/PillButton';
import { asHostRef, SoftFrame, type Measurable } from '../../components/SoftFrame';
import { formatDate, formatDayLabel, isFillerBreak, type TaskType } from '../../engine/scheduleEngine';
import { useScheduleStore } from '../../store/useScheduleStore';
import { colors, fonts, typeMeta } from '../../theme';

const QUICK_TYPES: TaskType[] = ['high_energy', 'physical', 'creative', 'low_energy', 'admin'];

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const frameRef = useRef<Measurable>(null);
  const poolRef = useRef<Measurable>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<TaskType>('creative');
  const [minutes, setMinutes] = useState(45);
  const [flights, setFlights] = useState<Array<{ id: string; fromX: number; fromY: number; toX: number; toY: number }>>([]);

  const selectedDate = useScheduleStore((state) => state.selectedDate);
  const plan = useScheduleStore((state) => state.plans[selectedDate]);
  const backlogCount = useScheduleStore((state) => state.backlog.length);
  const bufferMinutes = useScheduleStore((state) => state.bufferMinutes);
  const shiftSelected = useScheduleStore((state) => state.shiftSelected);
  const goToday = useScheduleStore((state) => state.goToday);
  const moveTask = useScheduleStore((state) => state.moveTask);
  const resizeTask = useScheduleStore((state) => state.resizeTask);
  const removeTask = useScheduleStore((state) => state.removeTask);
  const toggleDone = useScheduleStore((state) => state.toggleDone);
  const quickAdd = useScheduleStore((state) => state.quickAdd);

  const schedule = (plan?.schedule ?? []).filter((item) => !isFillerBreak(item));
  const today = formatDate(new Date());

  function handleSwipe(id: string, from: { x: number; y: number }) {
    frameRef.current?.measureInWindow((frameX, frameY) => {
      poolRef.current?.measureInWindow((poolX, poolY, poolWidth, poolHeight) => {
        setFlights((current) => [
          ...current,
          {
            id: `${id}-${Date.now()}`,
            fromX: from.x - frameX,
            fromY: from.y - frameY,
            toX: poolX - frameX + poolWidth / 2,
            toY: poolY - frameY + poolHeight / 2,
          },
        ]);
      });
    });
    removeTask(id);
  }

  return (
    <SoftFrame ref={frameRef}>
      <ScrollView
        style={styles.scroll}
        scrollEnabled={scrollEnabled}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>缓缓</Text>
            <Text style={styles.tagline}>把今天揉软一点</Text>
          </View>
          <View ref={asHostRef(poolRef)} collapsable={false}>
            <Pressable accessibilityLabel="明日池" onPress={() => router.push('/backlog')} style={styles.pool}>
              <Text style={styles.poolIcon}>🫧</Text>
              <Text style={styles.poolCount}>{backlogCount}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.dateRow}>
          <Pressable accessibilityLabel="前一天" onPress={() => shiftSelected(-1)} style={styles.arrow}>
            <Text style={styles.arrowText}>‹</Text>
          </Pressable>
          <Pressable onPress={goToday} style={styles.datePill}>
            <Text style={styles.dateText}>{formatDayLabel(selectedDate)}</Text>
          </Pressable>
          <Pressable accessibilityLabel="后一天" onPress={() => shiftSelected(1)} style={styles.arrow}>
            <Text style={styles.arrowText}>›</Text>
          </Pressable>
        </View>

        <View style={styles.actions}>
          <PillButton label="说一句，我来排" onPress={() => router.push('/compose')} testID="open-compose" />
          <Pressable onPress={() => router.push('/settings')} accessibilityLabel="设置">
            <Text style={styles.settings}>设置</Text>
          </Pressable>
        </View>

        <View style={styles.greeting} testID="today-greeting">
          <Text style={styles.greetingText}>{plan?.greeting || welcome(selectedDate === today)}</Text>
        </View>
        <Text style={styles.hint}>按住卡片可以挪时间，底部轻拉可以延长，左滑会轻轻飞进明日池。</Text>

        {schedule.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🍵</Text>
            <Text style={styles.emptyTitle}>今天还是一张柔软的白纸</Text>
            <Text style={styles.emptyBody}>不用先想好整点。把脑子里的事说出来，缓缓会帮你留出喘气的空档。</Text>
          </View>
        ) : (
          <LiquidTimeline
            schedule={schedule}
            bufferMinutes={bufferMinutes}
            showNow={selectedDate === today}
            onMove={moveTask}
            onResize={resizeTask}
            onSwipe={handleSwipe}
            onToggle={toggleDone}
            onInteraction={setScrollEnabled}
          />
        )}

        <View style={styles.quick}>
          <Pressable onPress={() => setAdding((value) => !value)}>
            <Text style={styles.quickTitle}>{adding ? '先不添加' : '加一件小事'}</Text>
          </Pressable>
          {adding ? (
            <View style={styles.quickForm}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="比如，给植物浇点水"
                placeholderTextColor={colors.inkSoft}
                style={styles.input}
              />
              <View style={styles.chips}>
                {QUICK_TYPES.map((type) => (
                  <Pressable key={type} onPress={() => setKind(type)} style={[styles.chip, kind === type && styles.chipOn]}>
                    <Text style={styles.chipText}>
                      {typeMeta[type].emoji} {typeMeta[type].label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.chips}>
                {[30, 45, 60].map((value) => (
                  <Pressable key={value} onPress={() => setMinutes(value)} style={[styles.chip, minutes === value && styles.chipOn]}>
                    <Text style={styles.chipText}>{value} 分钟</Text>
                  </Pressable>
                ))}
              </View>
              <PillButton
                label="放到下一个空档"
                onPress={() => {
                  const next = title.trim();
                  if (!next) return;
                  quickAdd(next, kind, minutes);
                  setTitle('');
                  setAdding(false);
                }}
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
      {flights.map((flight) => (
        <FlightDot
          key={flight.id}
          fromX={flight.fromX}
          fromY={flight.fromY}
          toX={flight.toX}
          toY={flight.toY}
          onDone={() => setFlights((current) => current.filter((item) => item.id !== flight.id))}
        />
      ))}
    </SoftFrame>
  );
}

function welcome(isToday: boolean) {
  if (!isToday) return '这一天还是软软的，想做的事可以慢慢放进来。';
  const hour = new Date().getHours();
  if (hour < 11) return '早上的脑子还在醒，我们慢慢排。';
  if (hour < 17) return '下午也可以很轻。想做的事，说一句就好。';
  return '晚上了，剩下的可以少一点。';
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  header: { paddingHorizontal: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontFamily: fonts.bold, fontSize: 34, color: colors.ink },
  tagline: { fontFamily: fonts.regular, color: colors.inkSoft, marginTop: 2 },
  pool: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  poolIcon: { fontSize: 22 },
  poolCount: { fontFamily: fonts.bold, color: colors.ink, fontSize: 12 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18 },
  arrow: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  arrowText: { fontSize: 24, color: colors.ink, lineHeight: 28 },
  datePill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card },
  dateText: { fontFamily: fonts.bold, color: colors.ink, fontSize: 15 },
  actions: { paddingHorizontal: 22, marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  settings: { fontFamily: fonts.semibold, color: colors.inkSoft, fontSize: 15 },
  greeting: {
    marginHorizontal: 22,
    marginTop: 16,
    backgroundColor: 'rgba(255,251,246,0.88)',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  greetingText: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24, color: colors.ink },
  hint: { marginHorizontal: 24, marginTop: 10, color: colors.inkSoft, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19 },
  empty: {
    marginHorizontal: 22,
    marginTop: 22,
    backgroundColor: colors.card,
    borderRadius: 28,
    padding: 22,
    alignItems: 'center',
  },
  emptyEmoji: { fontSize: 36 },
  emptyTitle: { marginTop: 8, fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  emptyBody: { marginTop: 6, textAlign: 'center', fontFamily: fonts.regular, color: colors.inkSoft, lineHeight: 21 },
  quick: { marginHorizontal: 22, marginTop: 22 },
  quickTitle: { fontFamily: fonts.bold, color: colors.sageDeep, fontSize: 16 },
  quickForm: { marginTop: 12, gap: 10 },
  input: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    color: colors.ink,
    fontSize: 16,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  chipOn: { backgroundColor: colors.sage, borderColor: colors.sage },
  chipText: { fontFamily: fonts.semibold, color: colors.ink, fontSize: 13 },
});
