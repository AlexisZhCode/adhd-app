import { View } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { SoftTabBar } from '../../components/SoftTabBar';
import { ToastBanner } from '../../components/ToastBanner';
import { useScheduleStore } from '../../store/useScheduleStore';
import { colors } from '../../theme';

export default function TabsLayout() {
  const toast = useScheduleStore((state) => state.toast);
  const dismissToast = useScheduleStore((state) => state.dismissToast);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Tabs
        tabBar={(props) => <SoftTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Tabs.Screen name="index" options={{ title: '今天' }} />
        <Tabs.Screen name="calendar" options={{ title: '月历' }} />
        <Tabs.Screen name="backlog" options={{ title: '明日池' }} />
        <Tabs.Screen name="longterm" options={{ title: '长期' }} />
      </Tabs>
      <ToastBanner message={toast} onDone={dismissToast} />
    </View>
  );
}
