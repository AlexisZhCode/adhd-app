import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

export function FlightDot({
  fromX,
  fromY,
  toX,
  toY,
  onDone,
}: {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  onDone: () => void;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, { duration: 720, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(onDone)();
    });
  }, [onDone, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value * 0.15,
    transform: [
      { translateX: fromX + (toX - fromX) * progress.value },
      { translateY: fromY + (toY - fromY) * progress.value - Math.sin(progress.value * Math.PI) * 36 },
      { scale: 1 - progress.value * 0.45 },
    ],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.dot, style]}>
      <Text style={styles.emoji}>🫧</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', left: 0, top: 0, zIndex: 30 },
  emoji: { fontSize: 28 },
});
