import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';

export function ToastBanner({ message, onDone }: { message: string | null; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const opacity = useSharedValue(0);
  const shift = useSharedValue(-8);

  useEffect(() => {
    if (!message) return;
    opacity.value = withTiming(1, { duration: 220 });
    shift.value = withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) });
    const timer = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 240 }, (finished) => {
        if (finished) runOnJS(onDone)();
      });
    }, 3000);
    return () => clearTimeout(timer);
  }, [message, onDone, opacity, shift]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: shift.value }],
  }));

  if (!message) return null;
  return (
    <Animated.View style={[styles.wrap, { top: insets.top + 8 }, style]} pointerEvents="box-none">
      <Pressable onPress={onDone} style={styles.card} accessibilityRole="text">
        <Text style={styles.text}>{message}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 20,
  },
  card: {
    backgroundColor: '#FFF8EE',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  text: { fontFamily: fonts.semibold, color: colors.ink, fontSize: 14, lineHeight: 20 },
});
