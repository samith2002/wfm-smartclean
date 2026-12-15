import type { Walkthrough, WalkthroughStatus } from '@wfm/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useWalkthrough } from '@/api/queries';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { NoticeBox } from '@/components/notice-box';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { TranscriptView } from '@/features/manual/transcript-view';
import { useSession } from '@/session/session-context';
import { colors, spacing, typography } from '@/theme/tokens';

/** How many pipeline stages are finished at each status. */
const STAGES_DONE: Record<WalkthroughStatus, number> = {
  awaiting_upload: 0,
  transcribing: 1,
  drafting: 2,
  draft_ready: 4,
  failed: 0,
};

/** Screen 7: progress of one walkthrough from upload to a draft waiting for review. */
export default function WalkthroughStatusScreen() {
  const { walkthroughId } = useLocalSearchParams<{ walkthroughId: string }>();
  const { strings } = useSession();
  const query = useWalkthrough(walkthroughId);
  const status = query.data?.walkthrough.status;
  const finished = status === 'draft_ready' || status === 'failed';

  return (
    <Screen
      title={strings.processing.title}
      footer={
        finished ? (
          <Button
            label={strings.processing.done}
            icon="checkmark"
            testID="walkthrough-done"
            onPress={() => router.back()}
          />
        ) : undefined
      }
    >
      <QueryState query={query}>
        {({ walkthrough }) => <WalkthroughProgress walkthrough={walkthrough} />}
      </QueryState>
    </Screen>
  );
}

function WalkthroughProgress({ walkthrough }: { walkthrough: Walkthrough }) {
  const { strings } = useSession();
  const { status } = walkthrough;
  const stages = [
    strings.processing.steps.uploaded,
    strings.processing.steps.transcribing,
    strings.processing.steps.drafting,
    strings.processing.steps.ready,
  ];
  const done = STAGES_DONE[status];

  return (
    <>
      {status === 'failed' ? (
        <NoticeBox
          title={strings.processing.failedTitle}
          message={strings.processing.failed[walkthrough.failureReason ?? 'processing_error']}
        />
      ) : (
        <Card style={styles.stages} testID={`walkthrough-status-${status}`}>
          {stages.map((label, index) => (
            <Stage
              key={label}
              label={label}
              state={index < done ? 'done' : index === done ? 'active' : 'waiting'}
              last={index === stages.length - 1}
            />
          ))}
        </Card>
      )}

      {status === 'draft_ready' ? (
        <NoticeBox
          tone="success"
          title={strings.processing.readyTitle}
          message={strings.processing.readyMessage}
        />
      ) : null}
      {status === 'draft_ready' || status === 'failed' ? null : (
        <Text style={styles.waiting}>{strings.processing.waiting}</Text>
      )}

      {walkthrough.transcript ? (
        <Section title={strings.processing.transcript} icon="mic-outline">
          <TranscriptView transcript={walkthrough.transcript} />
        </Section>
      ) : null}
    </>
  );
}

function Stage(props: { label: string; state: 'done' | 'active' | 'waiting'; last: boolean }) {
  const { state } = props;
  return (
    <View style={styles.stage}>
      <View style={styles.rail}>
        <View style={[styles.marker, state === 'done' && styles.markerDone]}>
          {state === 'active' ? (
            <ActivityIndicator size="small" color={colors.brand} />
          ) : state === 'done' ? (
            <Icon name="checkmark" size={14} color={colors.onBrand} />
          ) : null}
        </View>
        {props.last ? null : <View style={[styles.line, state === 'done' && styles.lineDone]} />}
      </View>
      <Text style={[styles.stageLabel, state === 'waiting' && styles.stageWaiting]}>
        {props.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stages: { gap: 0 },
  stage: { flexDirection: 'row', gap: spacing.md },
  rail: { alignItems: 'center', width: 24 },
  marker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerDone: { backgroundColor: colors.success, borderColor: colors.success },
  line: { width: 2, height: 18, backgroundColor: colors.border },
  lineDone: { backgroundColor: colors.success },
  stageLabel: { ...typography.bodyStrong, flex: 1, color: colors.text, paddingTop: 1 },
  stageWaiting: { color: colors.textTertiary, fontWeight: '400' },
  waiting: { ...typography.caption, color: colors.textSecondary },
});
