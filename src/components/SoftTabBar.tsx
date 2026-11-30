import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { colors, fonts } from '../theme';

const ICONS: Record<string, { label: string; icon: string }> = {
  index: { label: '今天', icon: '🌷' },
  calendar: { label: '月历', icon: '🌙' },
  backlog: { label: '明日池', icon: '🫧' },
  longterm: { label: '长期', icon: '🌱' },
};

export function SoftTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const item = ICONS[route.name] ?? { label: route.name, icon: '·' };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={item.label}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              style={[styles.tab, focused && styles.tabOn]}
            >
              <Text style={styles.icon}>{item.icon}</Text>
              <Text style={[styles.label, focused && styles.labelOn]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: 'transparent',
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,251,246,0.94)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    paddingVertical: 8,
    gap: 2,
  },
  tabOn: { backgroundColor: colors.sage },
  icon: { fontSize: 16 },
  label: { fontFamily: fonts.semibold, fontSize: 12, color: colors.inkSoft },
  labelOn: { color: colors.ink },
});
