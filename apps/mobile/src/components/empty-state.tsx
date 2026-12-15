import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme/tokens';

import { Icon, type IconName } from './icon';

/** Shown when a list loaded successfully but has nothing in it. */
export function EmptyState({ message, icon }: { message: string; icon?: IconName }) {
  return (
    <View style={styles.box}>
      <View style={styles.circle}>
        <Icon name={icon ?? 'file-tray-outline'} size={28} color={colors.brand} />
      </View>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
});
