import type { ManualNote } from '@wfm/shared';
import { StyleSheet, Text, View } from 'react-native';

import { useSession } from '@/session/session-context';
import { colors, spacing, typography } from '@/theme/tokens';

import { formatTimestamp, pick } from './format';

/** Bulleted notes from a walkthrough. `showSource` adds where in the recording each was said. */
export function ManualNotes(props: { notes: readonly ManualNote[]; showSource?: boolean }) {
  const { language, strings } = useSession();
  return (
    <View style={styles.list}>
      {props.notes.map((note) => (
        <View key={note.id} style={styles.row}>
          <View style={styles.bullet} />
          <View style={styles.texts}>
            <Text style={styles.text}>{pick(note.text, language)}</Text>
            {props.showSource && note.sourceTimestampSeconds !== null ? (
              <Text style={styles.source}>
                {strings.review.saidAt(formatTimestamp(note.sourceTimestampSeconds))}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 8, backgroundColor: colors.brand },
  texts: { flex: 1, gap: 2 },
  text: { ...typography.body, color: colors.text },
  source: { ...typography.caption, fontSize: 12, color: colors.textTertiary },
});
