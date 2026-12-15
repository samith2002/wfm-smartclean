import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/tokens';

import { Icon, type IconName } from './icon';

type Variant = 'primary' | 'secondary' | 'danger';

const CONTENT_COLOR: Record<Variant, string> = {
  primary: colors.onBrand,
  secondary: colors.brand,
  danger: colors.danger,
};

/** The app's one button. Shows a spinner and ignores taps while `busy`. */
export function Button(props: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
}) {
  const variant = props.variant ?? 'primary';
  const inactive = props.disabled === true || props.busy === true;
  const contentColor = CONTENT_COLOR[variant];
  return (
    <Pressable
      onPress={props.onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: inactive, busy: props.busy === true }}
      testID={props.testID}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        inactive && styles.inactive,
        pressed && styles.pressed,
      ]}
    >
      {props.busy ? (
        <ActivityIndicator color={contentColor} />
      ) : (
        <>
          {props.icon ? <Icon name={props.icon} size={18} color={contentColor} /> : null}
          <Text style={[styles.label, { color: contentColor }]}>{props.label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_TARGET + 6,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.brand, borderColor: colors.brand },
  secondary: { backgroundColor: colors.surface, borderColor: colors.brand },
  danger: { backgroundColor: colors.surface, borderColor: colors.danger },
  inactive: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  label: { fontSize: 15, fontWeight: '700' },
});
