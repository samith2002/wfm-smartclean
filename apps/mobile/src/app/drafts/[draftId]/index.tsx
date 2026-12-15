import type { GetDraftResponse } from '@wfm/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ApiRequestError } from '@/api/client';
import { useDraft, useReviewDraft } from '@/api/queries';
import { Button } from '@/components/button';
import { NoticeBox } from '@/components/notice-box';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { formatTimestamp, pick } from '@/features/manual/format';
import { ManualNotes } from '@/features/manual/manual-notes';
import { PhotoGallery } from '@/features/manual/photo-gallery';
import { TranscriptView } from '@/features/manual/transcript-view';
import { useSession } from '@/session/session-context';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/** Screen 9: a manager reads an AI draft against the contract and publishes or rejects it. */
export default function DraftReviewScreen() {
  const { draftId } = useLocalSearchParams<{ draftId: string }>();
  const { strings } = useSession();
  const query = useDraft(draftId);
  const review = useReviewDraft(draftId);
  // After a decision the mutation holds the freshest copy of the draft.
  const draft = review.data?.draft ?? query.data?.draft;
  const pending = draft?.status === 'pending_review';
  const alreadyReviewed =
    review.error instanceof ApiRequestError && review.error.kind === 'conflict';

  return (
    <Screen
      title={query.data?.area.name ?? strings.review.title}
      breadcrumb={query.data ? [query.data.property.name, query.data.department.name] : []}
      footer={
        draft && pending ? (
          <>
            <Button
              label={strings.review.publish}
              icon="checkmark-circle-outline"
              disabled={draft.content.steps.length === 0 || review.isPending}
              busy={review.isPending && review.variables.decision === 'publish'}
              testID="publish-draft"
              onPress={() => review.mutate({ decision: 'publish' })}
            />
            <View style={styles.secondaryActions}>
              <View style={styles.secondaryAction}>
                <Button
                  label={strings.edit.button}
                  variant="secondary"
                  icon="create-outline"
                  disabled={review.isPending}
                  testID="edit-draft"
                  onPress={() =>
                    router.push({ pathname: '/drafts/[draftId]/edit', params: { draftId } })
                  }
                />
              </View>
              <View style={styles.secondaryAction}>
                <Button
                  label={strings.review.reject}
                  variant="danger"
                  icon="close-circle-outline"
                  disabled={review.isPending}
                  busy={review.isPending && review.variables.decision === 'reject'}
                  testID="reject-draft"
                  onPress={() => review.mutate({ decision: 'reject' })}
                />
              </View>
            </View>
          </>
        ) : undefined
      }
    >
      {review.isError ? (
        <NoticeBox
          title={strings.review.title}
          message={alreadyReviewed ? strings.review.alreadyReviewed : strings.review.failed}
        />
      ) : null}
      <QueryState query={query}>
        {(data) => <DraftReview data={draft ? { ...data, draft } : data} />}
      </QueryState>
    </Screen>
  );
}

function DraftReview({ data }: { data: GetDraftResponse }) {
  const { area, transcript, draft } = data;
  const { strings, language } = useSession();
  const { content } = draft;

  const scopeText = new Map(area.scopeLines.map((line) => [line.id, line.text]));
  const notCovered = area.scopeLines.filter((line) => draft.scopeLinesNotCovered.includes(line.id));

  return (
    <>
      <View testID={`draft-status-${draft.status}`}>
        {draft.status === 'pending_review' ? (
          <NoticeBox
            tone="info"
            title={strings.drafts.status.pending_review}
            message={strings.review.aiNotice}
          />
        ) : draft.status === 'published' ? (
          <NoticeBox
            tone="success"
            title={strings.drafts.status.published}
            message={strings.review.published}
          />
        ) : (
          <NoticeBox title={strings.drafts.status.rejected} message={strings.review.rejected} />
        )}
      </View>

      {content.photos.length > 0 ? (
        <PhotoGallery
          photos={content.photos}
          emptyLabel={strings.area.noPhotos}
          photoLabel={strings.photos.position}
        />
      ) : null}

      <Section title={strings.manual.summary} icon="reader-outline">
        <Text style={styles.body}>{pick(content.summary, language)}</Text>
        <View style={styles.metaRow}>
          <Meta
            label={strings.area.estimatedTime}
            value={
              content.estimatedMinutes
                ? strings.manual.minutes(content.estimatedMinutes)
                : strings.area.notSet
            }
          />
          <Meta
            label={strings.area.deadline}
            value={content.deadline ? pick(content.deadline, language) : strings.area.notSet}
          />
        </View>
      </Section>

      <Section title={strings.review.steps} icon="list-outline">
        {content.steps.length === 0 ? (
          <Text style={styles.body}>{strings.review.noSteps}</Text>
        ) : (
          content.steps.map((step, index) => (
            <View key={step.id} style={styles.step} testID={`review-step-${index}`}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>{index + 1}</Text>
              </View>
              <View style={styles.stepTexts}>
                <Text style={styles.stepTitle}>{pick(step.title, language)}</Text>
                <Text style={styles.body}>{pick(step.detail, language)}</Text>
                <View style={styles.contract}>
                  {step.scopeLineIds.map((id) => (
                    <Text key={id} style={styles.contractText}>
                      <Text style={styles.contractLabel}>{strings.review.contractLine}: </Text>
                      {scopeText.get(id) ?? id}
                    </Text>
                  ))}
                </View>
                {step.sourceTimestampSeconds !== null ? (
                  <Text style={styles.source}>
                    {strings.review.saidAt(formatTimestamp(step.sourceTimestampSeconds))}
                  </Text>
                ) : null}
              </View>
            </View>
          ))
        )}
      </Section>

      {content.warnings.length > 0 ? (
        <Section title={strings.manual.warnings} icon="warning-outline">
          <ManualNotes notes={content.warnings} showSource />
        </Section>
      ) : null}

      {content.accessNotes.length > 0 ? (
        <Section title={strings.manual.accessNotes} icon="key-outline">
          <ManualNotes notes={content.accessNotes} showSource />
        </Section>
      ) : null}

      {draft.saidButNotInScope.length > 0 ? (
        <Section
          title={strings.review.notInScope}
          icon="remove-circle-outline"
          hint={strings.review.notInScopeHint}
        >
          <ManualNotes notes={draft.saidButNotInScope} showSource />
        </Section>
      ) : null}

      {notCovered.length > 0 ? (
        <Section
          title={strings.review.notCovered}
          icon="alert-circle-outline"
          hint={strings.review.notCoveredHint}
        >
          {notCovered.map((line) => (
            <Text key={line.id} style={styles.body}>
              • {line.text}
            </Text>
          ))}
        </Section>
      ) : null}

      {draft.followUpQuestions.length > 0 ? (
        <Section title={strings.review.questions} icon="help-circle-outline">
          {draft.followUpQuestions.map((question) => (
            <Text key={question.en} style={styles.body}>
              • {pick(question, language)}
            </Text>
          ))}
        </Section>
      ) : null}

      {transcript ? (
        <Section title={strings.review.transcript} icon="mic-outline">
          <TranscriptView transcript={transcript} />
        </Section>
      ) : null}
    </>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.meta}>
      <Text style={styles.metaLabel}>{label.toUpperCase()}</Text>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  secondaryActions: { flexDirection: 'row', gap: spacing.sm },
  secondaryAction: { flex: 1 },
  body: { ...typography.body, color: colors.text },
  metaRow: { flexDirection: 'row', gap: spacing.lg },
  meta: { flex: 1, gap: 2 },
  metaLabel: { ...typography.label, fontSize: 11, color: colors.textSecondary },
  metaValue: { ...typography.value, color: colors.text },
  step: { flexDirection: 'row', gap: spacing.md },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { color: colors.onBrand, fontSize: 13, fontWeight: '700' },
  stepTexts: { flex: 1, gap: spacing.xs },
  stepTitle: { ...typography.bodyStrong, color: colors.text },
  contract: {
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.canvas,
  },
  contractText: { ...typography.caption, fontSize: 12, color: colors.textSecondary },
  contractLabel: { fontWeight: '700', color: colors.text },
  source: { ...typography.caption, fontSize: 12, color: colors.textTertiary },
});
