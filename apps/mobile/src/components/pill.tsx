import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing } from '@/theme/tokens';

import { Icon, type IconName } from './icon';

export type PillTone = 'neutral' | 'warning' | 'success' | 'danger';

const TONES: Record<PillTone, { background: string; foreground: string }> = {
  neutral: { background: colors.surfaceMuted, foreground: colors.textSecondary },
  warning: { background: colors.warningBackground, foreground: colors.warning },
  success: { background: colors.successBackground, foreground: colors.success },
  danger: { background: colors.dangerBackground, foreground: colors.danger },
};

/** Small status label. Always pairs colour with an icon and words, never colour alone. */
export function Pill(props: { label: string; tone: PillTone; icon: IconName }) {
  const tone = TONES[props.tone];
  return (
    <View style={[styles.pill, { backgroundColor: tone.background }]}>
      <Icon name={props.icon} size={13} color={tone.foreground} />
      <Text style={[styles.text, { color: tone.foreground }]}>{props.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  text: { fontSize: 12, fontWeight: '600' },
});
