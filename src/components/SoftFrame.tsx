import { forwardRef, type Ref } from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { colors } from '../theme';

export type Measurable = {
  measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void;
};

export function asHostRef<T>(ref: Ref<Measurable | null>): Ref<T> {
  return ref as Ref<T>;
}

export const SoftFrame = forwardRef<Measurable, ViewProps>(function SoftFrame({ children, style, ...rest }, ref) {
  return (
    <View style={styles.page}>
      <View ref={asHostRef(ref)} style={[styles.phone, style]} {...rest}>
        <View pointerEvents="none" style={styles.blobSage} />
        <View pointerEvents="none" style={styles.blobPeach} />
        <View pointerEvents="none" style={styles.blobLilac} />
        {children}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.paper,
    alignItems: Platform.OS === 'web' ? 'center' : undefined,
  },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 440 : undefined,
    backgroundColor: colors.paper,
    overflow: 'hidden',
  },
  blobSage: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 120,
    backgroundColor: '#E4F0E2',
    top: -70,
    right: -60,
    opacity: 0.9,
  },
  blobPeach: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 100,
    backgroundColor: '#F8E3D8',
    top: 120,
    left: -80,
    opacity: 0.7,
  },
  blobLilac: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 90,
    backgroundColor: '#E9E0F6',
    bottom: 80,
    right: -40,
    opacity: 0.65,
  },
});

export const cardShadow = Platform.select({
  web: { boxShadow: '0 10px 24px rgba(120, 96, 70, 0.08)' },
  default: {
    shadowColor: '#CDBEA8',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
});
