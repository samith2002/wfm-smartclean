import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme/tokens';

import { Icon, type IconName } from './icon';

type Tone = 'warning' | 'success' | 'info';

const TONES: Record<Tone, { icon: IconName; color: string; background: string; border: string }> = {
  warning: {
    icon: 'warning',
    color: colors.warning,
    background: colors.warningBackground,
    border: colors.warningBorder,
  },
  success: {
    icon: 'checkmark-circle',
    color: colors.success,
    background: colors.successBackground,
    border: colors.successBackground,
  },
  info: {
    icon: 'information-circle',
    color: colors.brand,
    background: colors.brandSoft,
    border: colors.brandSoft,
  },
};

/**
 * Call-out box. "warning" is for things the reader must not miss, "success" confirms that
 * something finished, and "info" explains what the screen is showing.
 */
export function NoticeBox(props: { title: string; message: string; tone?: Tone }) {
  const tone = TONES[props.tone ?? 'warning'];
  return (
    <View
      style={[styles.box, { backgroundColor: tone.background, borderColor: tone.border }]}
      accessibilityRole={props.tone === 'warning' || !props.tone ? 'alert' : 'summary'}
    >
      <Icon name={tone.icon} size={20} color={tone.color} />
      <View style={styles.texts}>
        <Text style={styles.title}>{props.title}</Text>
        <Text style={styles.message}>{props.message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radii.md,
  },
  texts: { flex: 1, gap: 2 },
  title: { ...typography.bodyStrong, color: colors.text },
  message: { ...typography.caption, fontSize: 14, color: colors.text },
});
