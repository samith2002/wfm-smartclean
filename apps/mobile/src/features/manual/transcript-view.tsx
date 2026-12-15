import type { Transcript } from '@wfm/shared';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme/tokens';

import { formatTimestamp } from './format';

/** The verbatim walkthrough transcript, one timed line per segment. */
export function TranscriptView({ transcript }: { transcript: Transcript }) {
  return (
    <View style={styles.list}>
      {transcript.segments.map((segment) => (
        <View key={`${segment.startSeconds}-${segment.endSeconds}`} style={styles.row}>
          <View style={styles.timeChip}>
            <Text style={styles.time}>{formatTimestamp(segment.startSeconds)}</Text>
          </View>
          <Text style={styles.text}>{segment.text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  timeChip: {
    minWidth: 44,
    paddingVertical: 2,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
  },
  time: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  text: { ...typography.caption, fontSize: 14, flex: 1, color: colors.text },
});
