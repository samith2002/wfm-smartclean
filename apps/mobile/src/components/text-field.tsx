import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, MIN_TOUCH_TARGET, radii, spacing, typography } from '@/theme/tokens';

/** Labelled text input used on edit forms. */
export function TextField(props: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  numeric?: boolean;
  placeholder?: string;
  maxLength?: number;
  testID?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label.toUpperCase()}</Text>
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        multiline={props.multiline === true}
        keyboardType={props.numeric ? 'number-pad' : 'default'}
        placeholder={props.placeholder}
        maxLength={props.maxLength}
        placeholderTextColor={colors.textTertiary}
        accessibilityLabel={props.label}
        testID={props.testID}
        style={[styles.input, props.multiline && styles.multiline]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textSecondary },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
    color: colors.text,
    fontSize: 15,
    lineHeight: 21,
  },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
});
