import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { closeOverlay } from '../closeOverlay';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SoftFrame } from '../components/SoftFrame';
import { useScheduleStore } from '../store/useScheduleStore';
import { colors, fonts } from '../theme';

const BUFFERS = [15, 20, 30];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const bufferMinutes = useScheduleStore((state) => state.bufferMinutes);
  const setBufferMinutes = useScheduleStore((state) => state.setBufferMinutes);

  return (
    <SoftFrame>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 40, paddingHorizontal: 22 }}>
        <View style={styles.top}>
          <Text style={styles.brand}>设置</Text>
          <Pressable accessibilityLabel="关闭" onPress={closeOverlay}>
            <Text style={styles.close}>关闭</Text>
          </Pressable>
        </View>
        <Text style={styles.lead}>AI 排程走缓缓自己的服务，不用填钥匙。排程服务没空时，会先用本地节奏顶上。</Text>
        <Text style={styles.label}>任务之间的缓冲</Text>
        <View style={styles.buffers}>
          {BUFFERS.map((value) => (
            <Pressable key={value} onPress={() => setBufferMinutes(value)} style={[styles.buffer, bufferMinutes === value && styles.bufferOn]}>
              <Text style={styles.bufferText}>{value} 分钟</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SoftFrame>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontFamily: fonts.bold, fontSize: 34, color: colors.ink },
  close: { fontFamily: fonts.semibold, color: colors.inkSoft, fontSize: 16 },
  lead: { marginTop: 6, marginBottom: 16, fontFamily: fonts.regular, color: colors.inkSoft, lineHeight: 21 },
  label: { fontFamily: fonts.bold, color: colors.ink, marginBottom: 8, marginTop: 8 },
  buffers: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  buffer: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  bufferOn: { backgroundColor: colors.sage, borderColor: colors.sage },
  bufferText: { fontFamily: fonts.semibold, color: colors.ink },
});
