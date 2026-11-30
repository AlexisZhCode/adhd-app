import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { closeOverlay } from '../closeOverlay';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PillButton } from '../components/PillButton';
import { SoftFrame } from '../components/SoftFrame';
import { planFromText, SAMPLE_PROMPT, withRepeatingHabits, type PlanDraft } from '../engine/scheduleEngine';
import { planWithApi } from '../services/gemini';
import { useScheduleStore } from '../store/useScheduleStore';
import { colors, fonts, typeMeta } from '../theme';

export default function ComposeScreen() {
  const insets = useSafeAreaInsets();
  const selectedDate = useScheduleStore((state) => state.selectedDate);
  const bufferMinutes = useScheduleStore((state) => state.bufferMinutes);
  const applyPlan = useScheduleStore((state) => state.applyPlan);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function generate(forceLocal = false) {
    const input = text.trim();
    if (!input) {
      setError('先随便说一句今天想做的事。');
      return;
    }
    setLoading(true);
    setError(null);
    setNote(null);
    try {
      const now = new Date();
      let next: PlanDraft;
      if (forceLocal) {
        next = planFromText(input, { date: selectedDate, now, bufferMinutes });
        setNote('这次用的是缓缓自己的节奏。');
      } else {
        try {
          next = await planWithApi({ input, date: selectedDate, now, bufferMinutes });
        } catch (apiError) {
          next = planFromText(input, { date: selectedDate, now, bufferMinutes });
          const detail = apiError instanceof Error ? apiError.message : '排程服务这次没有接上';
          setNote(`AI 排程暂时没接上（${detail}），先用缓缓本地节奏。`);
        }
      }
      setDraft({
        ...next,
        schedule: withRepeatingHabits(input, next.schedule, { date: selectedDate, now }),
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '这次没有排成');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SoftFrame>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 40, paddingHorizontal: 22 }} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <Text style={styles.brand}>说一句</Text>
          <Pressable accessibilityLabel="关闭" onPress={closeOverlay}>
            <Text style={styles.close}>关闭</Text>
          </Pressable>
        </View>
        <Text style={styles.lead}>不用写钟点。把脑子里的事倒出来，缓缓会加上时间和喘气的空档。</Text>
        <TextInput
          testID="compose-input"
          value={text}
          onChangeText={setText}
          multiline
          placeholder={SAMPLE_PROMPT}
          placeholderTextColor="#B3A8B8"
          style={styles.input}
        />
        <View style={styles.row}>
          <PillButton label="填入示例" tone="quiet" onPress={() => setText(SAMPLE_PROMPT)} />
          <PillButton testID="generate-button" label={loading ? '在听你说…' : '生成今天的节奏'} disabled={loading} onPress={() => void generate(false)} />
        </View>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.error}>{error}</Text>
            <PillButton label="先用缓缓自己的节奏" tone="quiet" onPress={() => void generate(true)} />
          </View>
        ) : null}
        {draft ? (
          <View style={styles.preview} testID="plan-preview">
            <Text style={styles.greeting}>{draft.greeting}</Text>
            {draft.schedule.map((item) => (
              <View key={item.id} style={styles.item}>
                <Text style={styles.time}>{item.startTime}</Text>
                <View style={styles.itemCopy}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.itemMeta}>
                    {typeMeta[item.type].emoji} {typeMeta[item.type].label} · {item.duration} 分钟
                  </Text>
                </View>
              </View>
            ))}
            {draft.backlog.length > 0 ? (
              <Text style={styles.backlog}>明日池：{draft.backlog.join('、')}</Text>
            ) : null}
            <PillButton
              testID="apply-plan"
              label="放到这一天"
              onPress={() => {
                applyPlan(draft);
                closeOverlay();
              }}
            />
          </View>
        ) : null}
      </ScrollView>
    </SoftFrame>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontFamily: fonts.bold, fontSize: 34, color: colors.ink },
  close: { fontFamily: fonts.semibold, color: colors.inkSoft, fontSize: 16 },
  lead: { marginTop: 6, fontFamily: fonts.regular, color: colors.inkSoft, lineHeight: 21 },
  input: {
    marginTop: 16,
    minHeight: 150,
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
  row: { marginTop: 14, gap: 10 },
  note: { marginTop: 12, fontFamily: fonts.regular, color: colors.inkSoft, lineHeight: 20 },
  errorBox: { marginTop: 12, gap: 10 },
  error: { fontFamily: fonts.semibold, color: colors.coral, lineHeight: 20 },
  preview: { marginTop: 18, backgroundColor: 'rgba(255,251,246,0.92)', borderRadius: 24, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.line },
  greeting: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24, color: colors.ink },
  item: { flexDirection: 'row', gap: 12, paddingVertical: 6 },
  time: { width: 52, fontFamily: fonts.bold, color: colors.sageDeep, marginTop: 2 },
  itemCopy: { flex: 1 },
  itemTitle: { fontFamily: fonts.semibold, color: colors.ink, fontSize: 15 },
  itemMeta: { fontFamily: fonts.regular, color: colors.inkSoft, marginTop: 2, fontSize: 12 },
  backlog: { fontFamily: fonts.regular, color: colors.inkSoft, lineHeight: 20 },
});
