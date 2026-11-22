import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts } from '../theme';

export function PillButton({
  label,
  onPress,
  tone = 'primary',
  disabled = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'quiet';
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        tone === 'quiet' ? styles.quiet : styles.primary,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text style={[styles.label, tone === 'quiet' ? styles.quietLabel : styles.primaryLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: 999,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.sageDeep },
  quiet: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  disabled: { opacity: 0.45 },
  pressed: { transform: [{ scale: 0.98 }] },
  label: { fontFamily: fonts.semibold, fontSize: 16 },
  primaryLabel: { color: '#FFFBF6' },
  quietLabel: { color: colors.ink },
});
