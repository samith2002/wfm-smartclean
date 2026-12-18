import type { DraftStatus, DraftSummary } from '@wfm/shared';
import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { useDrafts } from '@/api/queries';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import type { IconName } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Pill, type PillTone } from '@/components/pill';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { useSession } from '@/session/session-context';
import { colors, spacing, typography } from '@/theme/tokens';

const LOOK: Record<DraftStatus, { tone: PillTone; icon: IconName }> = {
  pending_review: { tone: 'warning', icon: 'time-outline' },
  published: { tone: 'success', icon: 'checkmark-circle' },
  rejected: { tone: 'danger', icon: 'close-circle' },
};

/** Screen 8: the manager's inbox of AI drafts, with those still waiting for a decision first. */
export default function DraftsInboxScreen() {
  const { strings } = useSession();
  const query = useDrafts();

  return (
    <Screen title={strings.drafts.title}>
      <QueryState query={query}>
        {({ drafts }) => {
          const pending = drafts.filter((draft) => draft.status === 'pending_review');
          const reviewed = drafts.filter((draft) => draft.status !== 'pending_review');
          return (
            <>
              {pending.length === 0 ? (
                <EmptyState message={strings.drafts.empty} icon="checkmark-done-outline" />
              ) : (
                pending.map((draft, index) => (
                  <DraftRow key={draft.id} draft={draft} testID={`draft-${index}`} />
                ))
              )}
              {reviewed.length > 0 ? (
                <>
                  <Text style={styles.groupTitle} accessibilityRole="header">
                    {strings.drafts.reviewed.toUpperCase()}
                  </Text>
                  {reviewed.map((draft, index) => (
                    <DraftRow key={draft.id} draft={draft} testID={`reviewed-${index}`} />
                  ))}
                </>
              ) : null}
            </>
          );
        }}
      </QueryState>
      <Button
        label={strings.drafts.browse}
        variant="secondary"
        icon="business-outline"
        testID="browse-properties"
        onPress={() => router.push('/properties')}
      />
      <Button
        label={strings.issues.title}
        variant="secondary"
        icon="alert-circle-outline"
        testID="reported-problems"
        onPress={() => router.push('/issues')}
      />
    </Screen>
  );
}

function DraftRow({ draft, testID }: { draft: DraftSummary; testID: string }) {
  const { strings } = useSession();
  const details = [
    strings.drafts.steps(draft.stepCount),
    ...(draft.openQuestionCount > 0 ? [strings.drafts.questions(draft.openQuestionCount)] : []),
  ];
  return (
    <ListRow
      icon="document-text-outline"
      title={draft.areaName}
      subtitle={`${draft.propertyName} › ${draft.departmentName}\n${details.join(' · ')}`}
      trailing={<Pill label={strings.drafts.status[draft.status]} {...LOOK[draft.status]} />}
      testID={testID}
      onPress={() => router.push({ pathname: '/drafts/[draftId]', params: { draftId: draft.id } })}
    />
  );
}

const styles = StyleSheet.create({
  groupTitle: { ...typography.label, color: colors.textSecondary, marginTop: spacing.md },
});
