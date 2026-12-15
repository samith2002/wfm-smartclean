import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, elevation, radii, spacing } from '@/theme/tokens';

/** White rounded surface that groups related content on the tinted page background. */
export function Card(props: { children: ReactNode; style?: ViewStyle; testID?: string }) {
  return (
    <View style={[styles.card, props.style]} testID={props.testID}>
      {props.children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    ...elevation.card,
  },
});
