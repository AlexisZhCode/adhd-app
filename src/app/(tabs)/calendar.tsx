import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SoftFrame } from '../../components/SoftFrame';
import { formatDate, formatDayLabel, isFillerBreak, monthGrid } from '../../engine/scheduleEngine';
import { nudge } from '../../haptics';
import { useScheduleStore } from '../../store/useScheduleStore';
import { colors, fonts, typeMeta } from '../../theme';

const WEEK = ['一', '二', '三', '四', '五', '六', '日'];

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const selectedDate = useScheduleStore((state) => state.selectedDate);
  const plans = useScheduleStore((state) => state.plans);
  const setSelectedDate = useScheduleStore((state) => state.setSelectedDate);
  const toggleDone = useScheduleStore((state) => state.toggleDone);
  const [cursor, setCursor] = useState(() => monthOf(selectedDate));

  useEffect(() => {
    setCursor(monthOf(selectedDate));
  }, [selectedDate]);

  const cells = monthGrid(cursor.year, cursor.month);
  const schedule = (plans[selectedDate]?.schedule ?? []).filter((item) => !isFillerBreak(item));
  const today = formatDate(new Date());

  return (
    <SoftFrame>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 28 }}>
        <Text style={styles.brand}>月历</Text>
        <Text style={styles.tagline}>点一天，看看那张柔软的清单。</Text>
        <View style={styles.monthRow}>
          <Pressable accessibilityLabel="上个月" onPress={() => shiftMonth(-1)} style={styles.arrow}>
            <Text style={styles.arrowText}>‹</Text>
          </Pressable>
          <Text style={styles.month}>{cursor.year}年{cursor.month + 1}月</Text>
          <Pressable accessibilityLabel="下个月" onPress={() => shiftMonth(1)} style={styles.arrow}>
            <Text style={styles.arrowText}>›</Text>
          </Pressable>
        </View>
        <View style={styles.week}>
          {WEEK.map((day) => (
            <Text key={day} style={styles.weekText}>{day}</Text>
          ))}
        </View>
        <View style={styles.grid}>
          {cells.map((cell, index) => {
            if (!cell) return <View key={`empty-${index}`} style={styles.cell} />;
            const items = plans[cell.iso]?.schedule.filter((item) => item.type !== 'break') ?? [];
            const selected = cell.iso === selectedDate;
            return (
              <Pressable
                key={cell.iso}
                accessibilityLabel={formatDayLabel(cell.iso)}
                onPress={() => setSelectedDate(cell.iso)}
                style={[styles.cell, selected && styles.cellOn, cell.iso === today && styles.today]}
              >
                <Text style={[styles.day, selected && styles.dayOn]}>{Number(cell.iso.slice(-2))}</Text>
                <View style={styles.dots}>
                  {items.slice(0, 3).map((item) => (
                    <View key={item.id} style={[styles.dot, { backgroundColor: typeMeta[item.type].ink }]} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.listCard}>
          <Text style={styles.listTitle}>{formatDayLabel(selectedDate)}</Text>
          {schedule.length === 0 ? (
            <Text style={styles.empty}>这一天还空着，空着也很好。</Text>
          ) : (
            schedule.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!item.done }}
                onPress={() => {
                  if (item.type === 'break') return;
                  nudge('select');
                  toggleDone(item.id);
                }}
                style={styles.todo}
              >
                <View style={[styles.check, item.done && styles.checkOn, { borderColor: typeMeta[item.type].ink }]}>
                  {item.done ? <Text style={styles.checkMark}>✓</Text> : null}
                </View>
                <View style={styles.todoCopy}>
                  <Text style={[styles.todoTitle, item.done && styles.todoDone]}>{item.title}</Text>
                  <Text style={styles.todoMeta}>
                    {item.startTime}–{item.endTime} · {typeMeta[item.type].label}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
          <Pressable onPress={() => router.push('/')} style={styles.link}>
            <Text style={styles.linkText}>在时间轴里看这一天</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SoftFrame>
  );

  function shiftMonth(delta: number) {
    setCursor((current) => {
      const date = new Date(current.year, current.month + delta, 1);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
  }
}

function monthOf(iso: string) {
  const [year, month] = iso.split('-').map(Number);
  return { year, month: month - 1 };
}

const styles = StyleSheet.create({
  brand: { paddingHorizontal: 22, fontFamily: fonts.bold, fontSize: 34, color: colors.ink },
  tagline: { paddingHorizontal: 22, marginTop: 4, fontFamily: fonts.regular, color: colors.inkSoft },
  monthRow: { marginTop: 18, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  arrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 24, color: colors.ink },
  week: { flexDirection: 'row', paddingHorizontal: 12, marginTop: 12 },
  weekText: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, color: colors.inkSoft, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, marginTop: 6 },
  cell: { width: '14.28%', minHeight: 52, alignItems: 'center', paddingVertical: 4, borderRadius: 14 },
  cellOn: { backgroundColor: colors.sage },
  today: { borderWidth: 1, borderColor: colors.line },
  day: { fontFamily: fonts.bold, color: colors.ink, fontSize: 14 },
  dayOn: { color: colors.ink },
  dots: { flexDirection: 'row', gap: 3, marginTop: 4, minHeight: 6 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  listCard: {
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: 'rgba(255,251,246,0.92)',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  listTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink, marginBottom: 8 },
  empty: { fontFamily: fonts.regular, color: colors.inkSoft, lineHeight: 21 },
  todo: { flexDirection: 'row', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, marginTop: 2 },
  checkOn: { backgroundColor: colors.sageDeep },
  checkMark: { color: '#FFFBF6', textAlign: 'center', fontSize: 12, fontFamily: fonts.bold },
  todoCopy: { flex: 1 },
  todoTitle: { fontFamily: fonts.semibold, color: colors.ink, fontSize: 15 },
  todoDone: { opacity: 0.55 },
  todoMeta: { fontFamily: fonts.regular, color: colors.inkSoft, marginTop: 2, fontSize: 12 },
  link: { marginTop: 8, paddingVertical: 8 },
  linkText: { fontFamily: fonts.bold, color: colors.sageDeep },
});
