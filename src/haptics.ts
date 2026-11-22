import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export function nudge(kind: 'select' | 'soft' | 'success' = 'soft') {
  if (Platform.OS === 'web') return;
  const action =
    kind === 'select'
      ? Haptics.selectionAsync()
      : kind === 'success'
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
  void action.catch(() => undefined);
}
