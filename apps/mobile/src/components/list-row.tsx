import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, elevation, radii, spacing, typography } from '@/theme/tokens';

import { Icon, type IconName } from './icon';

/** A tappable card used for every list in the app. */
export function ListRow(props: {
  title: string;
  subtitle?: string;
  /** Icon shown in the tinted tile before the title. */
  icon?: IconName;
  /** Short text shown in the tile instead of an icon, e.g. the contract letter "A". */
  leading?: string;
  trailing?: ReactNode;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      testID={props.testID}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {props.leading || props.icon ? (
        <View style={styles.tile}>
          {props.leading ? (
            <Text style={styles.tileText}>{props.leading}</Text>
          ) : props.icon ? (
            <Icon name={props.icon} size={22} color={colors.brand} />
          ) : null}
        </View>
      ) : null}
      <View style={styles.texts}>
        <Text style={styles.title}>{props.title}</Text>
        {props.subtitle ? <Text style={styles.subtitle}>{props.subtitle}</Text> : null}
        {props.trailing}
      </View>
      <Icon name="chevron-forward" size={18} color={colors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 72,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    ...elevation.card,
  },
  pressed: { backgroundColor: colors.surfaceMuted },
  tile: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: { color: colors.brand, fontWeight: '800', fontSize: 16 },
  texts: { flex: 1, gap: 2 },
  title: { ...typography.heading, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textSecondary },
});
