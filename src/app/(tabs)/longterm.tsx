import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PillButton } from '../../components/PillButton';
import { SoftFrame } from '../../components/SoftFrame';
import { describeCalendar, type LongPlanDraft } from '../../engine/longPlan';
import { formatDate } from '../../engine/scheduleEngine';
import { longPlanWithApi, type LongPlanMessage } from '../../services/longPlan';
import { useScheduleStore } from '../../store/useScheduleStore';
import { colors, fonts } from '../../theme';

export default function LongTermScreen() {
  const insets = useSafeAreaInsets();
  const applyLongPlan = useScheduleStore((state) => state.applyLongPlan);
  const plans = useScheduleStore((state) => state.plans);
  const [goal, setGoal] = useState('');
  const [note, setNote] = useState('');
  const [history, setHistory] = useState<LongPlanMessage[]>([]);
  const [draft, setDraft] = useState<LongPlanDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);

  async function ask(messages: LongPlanMessage[]) {
    setBusy(true);
    setError('');
    try {
      const next = await longPlanWithApi(messages, new Date(), describeCalendar(plans, formatDate(new Date())));
      setHistory([...messages, { role: 'assistant', content: next.summary }]);
      setDraft(next);
      setNote('');
      setExpanded(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '长期计划这次没有接上');
    } finally {
      setBusy(false);
    }
  }

  const rest = draft && draft.days.length > 6 ? draft.days.length - 6 : 0;
  const shown = draft ? (expanded ? draft.days : draft.days.slice(0, 6)) : [];

  return (
    <SoftFrame>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 32, paddingHorizontal: 22 }}
      >
        <Text style={styles.brand}>做一个长期计划</Text>
        <Text style={styles.tagline}>可以排一段日子，也可以改月历里已经放好的安排。看清楚时间，再放进去。</Text>

        {!draft ? (
          <>
            <TextInput
              value={goal}
              onChangeText={setGoal}
              multiline
              placeholder="新的计划，或改已经排好的日子。比如：已经排好的学习都要在晚上 10:30 前结束。"
              placeholderTextColor="#B3A8B8"
              style={styles.input}
            />
            <View style={styles.row}>
              <PillButton
                label={busy ? '正在写…' : '生成计划'}
                disabled={busy || goal.trim().length < 4}
                onPress={() => ask([{ role: 'user', content: goal.trim() }])}
              />
            </View>
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.summary}>{draft.summary}</Text>
            <Text style={styles.meta}>将改 {draft.days.length} 天的月历</Text>
            {shown.map((day) => (
              <Text key={day.date} style={styles.day}>
                {day.date.slice(5)} · {day.schedule.map((item) => `${item.startTime}–${item.endTime} ${item.title}`).join('、')}
              </Text>
            ))}
            {rest > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={expanded ? '收起后面的日子' : `展开还有的 ${rest} 天`}
                hitSlop={8}
                onPress={() => setExpanded((open) => !open)}
              >
                <Text style={styles.more}>{expanded ? '收起' : `还有 ${rest} 天`}</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {draft ? (
          <>
            <TextInput
              value={note}
              onChangeText={setNote}
              multiline
              placeholder="哪里要改？比如把学习都改到晚上 10:30 前结束。"
              placeholderTextColor="#B3A8B8"
              style={[styles.input, styles.noteInput]}
            />
            <View style={styles.row}>
              <PillButton
                label={busy ? '正在改…' : '按这个改'}
                disabled={busy || note.trim().length < 2}
                onPress={() => ask([...history, { role: 'user', content: note.trim() }])}
              />
              <PillButton
                label="放到月历"
                disabled={busy}
                onPress={() => {
                  applyLongPlan(draft.days);
                  router.push('/calendar');
                }}
              />
              <PillButton
                label="重写"
                tone="quiet"
                disabled={busy}
                onPress={() => {
                  setDraft(null);
                  setHistory([]);
                  setNote('');
                  setError('');
                  setExpanded(false);
                }}
              />
            </View>
          </>
        ) : null}
      </ScrollView>
    </SoftFrame>
  );
}

const styles = StyleSheet.create({
  brand: { fontFamily: fonts.bold, fontSize: 32, color: colors.ink },
  tagline: { marginTop: 6, fontFamily: fonts.regular, color: colors.inkSoft, lineHeight: 21 },
  input: {
    marginTop: 16,
    minHeight: 140,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  noteInput: { minHeight: 88 },
  row: { marginTop: 14, gap: 10 },
  card: {
    marginTop: 16,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 8,
  },
  summary: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.ink },
  meta: { fontFamily: fonts.semibold, color: colors.inkSoft, fontSize: 13 },
  more: { fontFamily: fonts.bold, color: colors.sageDeep, fontSize: 14, paddingVertical: 4 },
  day: { fontFamily: fonts.regular, color: colors.ink, lineHeight: 20 },
  error: { marginTop: 12, fontFamily: fonts.semibold, color: colors.coral, lineHeight: 20 },
});
