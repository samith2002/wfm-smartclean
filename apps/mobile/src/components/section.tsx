import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme/tokens';

import { Card } from './card';
import { Icon, type IconName } from './icon';

/** A titled card on a longer screen, with an optional icon and line of explanation. */
export function Section(props: {
  title: string;
  icon?: IconName;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <View style={styles.header}>
        {props.icon ? <Icon name={props.icon} size={18} color={colors.brand} /> : null}
        <Text style={styles.title} accessibilityRole="header">
          {props.title}
        </Text>
      </View>
      {props.hint ? <Text style={styles.hint}>{props.hint}</Text> : null}
      {props.children}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.heading, color: colors.text, flex: 1 },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: -spacing.sm },
});
