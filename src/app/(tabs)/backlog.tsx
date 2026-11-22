import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PillButton } from '../../components/PillButton';
import { SoftFrame } from '../../components/SoftFrame';
import { useScheduleStore } from '../../store/useScheduleStore';
import { colors, fonts } from '../../theme';

export default function BacklogScreen() {
  const insets = useSafeAreaInsets();
  const backlog = useScheduleStore((state) => state.backlog);
  const scheduleBacklog = useScheduleStore((state) => state.scheduleBacklog);
  const releaseBacklog = useScheduleStore((state) => state.releaseBacklog);

  return (
    <SoftFrame>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 32, paddingHorizontal: 22 }}>
        <Text style={styles.brand}>明日池</Text>
        <Text style={styles.tagline}>先放在这里，不代表没做。口袋是软的。</Text>
        {backlog.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🫧</Text>
            <Text style={styles.emptyTitle}>这里安安静静的</Text>
            <Text style={styles.emptyBody}>左滑今天的卡片，它会轻轻飞进来。想做的时候再捞出去就好。</Text>
          </View>
        ) : (
          backlog.map((item) => (
            <View key={item.id} style={styles.card} testID={`pocket-${item.id}`}>
              <Text style={styles.title}>{item.title}</Text>
              <View style={styles.row}>
                <PillButton label="放进今天" onPress={() => scheduleBacklog(item.id)} />
                <Pressable onPress={() => releaseBacklog(item.id)} accessibilityLabel="先不放在口袋里">
                  <Text style={styles.release}>先不放在口袋里</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SoftFrame>
  );
}

const styles = StyleSheet.create({
  brand: { fontFamily: fonts.bold, fontSize: 34, color: colors.ink },
  tagline: { marginTop: 4, fontFamily: fonts.regular, color: colors.inkSoft, lineHeight: 21 },
  empty: { marginTop: 28, backgroundColor: colors.card, borderRadius: 28, padding: 22, alignItems: 'center' },
  emptyEmoji: { fontSize: 36 },
  emptyTitle: { marginTop: 8, fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  emptyBody: { marginTop: 6, textAlign: 'center', fontFamily: fonts.regular, color: colors.inkSoft, lineHeight: 21 },
  card: {
    marginTop: 14,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },
  title: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  release: { fontFamily: fonts.semibold, color: colors.inkSoft },
});
