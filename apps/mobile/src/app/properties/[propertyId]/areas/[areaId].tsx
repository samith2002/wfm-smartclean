import type { Area, Language, ManualContent, ManualPhoto, PublishedManual } from '@wfm/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useArea } from '@/api/queries';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Checklist, type ChecklistItem } from '@/components/checklist';
import { Icon, type IconName } from '@/components/icon';
import { NoticeBox } from '@/components/notice-box';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { StatusBadge } from '@/components/status-badge';
import { useChecklist } from '@/features/checklist/use-checklist';
import { pick } from '@/features/manual/format';
import { ManualNotes } from '@/features/manual/manual-notes';
import { PhotoGallery } from '@/features/manual/photo-gallery';
import { StepPhotos } from '@/features/manual/step-photos';
import { useReadAloud } from '@/features/speech/use-read-aloud';
import { useSession } from '@/session/session-context';
import { colors, spacing, typography } from '@/theme/tokens';

/** The reference photos a manager attached to one step, in the order they were attached. */
function photosForStep(manual: ManualContent | null, stepId: string): ManualPhoto[] {
  const step = manual?.steps.find((candidate) => candidate.id === stepId);
  if (!manual || !step) return [];
  return step.photoIds
    .map((id) => manual.photos.find((photo) => photo.id === id))
    .filter((photo): photo is ManualPhoto => photo !== undefined);
}

function scopeLineText(line: Area['scopeLines'][number], language: Language): string {
  return language === 'es' ? (line.textEs ?? line.text) : line.text;
}

/**
 * The tick-off list for an area.
 * With a published manual: its steps first, then any contract line no step covers, so a
 * contract obligation never disappears just because the walkthrough skipped it.
 * Without one: the contract scope lines as they are.
 */
function toChecklistItems(
  area: Area,
  manual: ManualContent | null,
  language: Language,
  alsoInScope: string,
): ChecklistItem[] {
  const scopeItems = (lines: Area['scopeLines'], detail?: string): ChecklistItem[] =>
    lines.map((line) => ({
      id: line.id,
      text: scopeLineText(line, language),
      ...(detail ? { detail } : {}),
    }));
  if (!manual) return scopeItems(area.scopeLines);

  const covered = new Set(manual.steps.flatMap((step) => step.scopeLineIds));
  return [
    ...manual.steps.map((step) => ({
      id: step.id,
      text: pick(step.title, language),
      detail: pick(step.detail, language),
    })),
    ...scopeItems(
      area.scopeLines.filter((line) => !covered.has(line.id)),
      alsoInScope,
    ),
  ];
}

/** Screen 5: what to clean in one area, modelled on the client's concept screen. */
export default function AreaInstructionsScreen() {
  const { propertyId, areaId } = useLocalSearchParams<{ propertyId: string; areaId: string }>();
  const query = useArea(propertyId, areaId);

  return (
    <Screen
      title={query.data?.area.name}
      breadcrumb={query.data ? [query.data.property.name, query.data.department.name] : []}
    >
      <QueryState query={query}>
        {({ area, property, manual }) => (
          <AreaInstructions area={area} manual={manual} schedulingNote={property.schedulingNote} />
        )}
      </QueryState>
    </Screen>
  );
}

function AreaInstructions(props: {
  area: Area;
  manual: PublishedManual | null;
  schedulingNote: string | null;
}) {
  const { area, schedulingNote } = props;
  const manual = props.manual?.content ?? null;
  const { strings, language, role } = useSession();
  const { checkedIds, toggle } = useChecklist(area.id);
  const readAloud = useReadAloud();

  const items = toChecklistItems(area, manual, language, strings.manual.alsoInScope);
  const spanishMissing = language === 'es' && area.scopeLines.some((line) => line.textEs === null);
  const spanishShown = language === 'es' && (manual !== null || !spanishMissing);

  const spoken = [
    ...items.map((item) => (item.detail ? `${item.text}. ${item.detail}` : item.text)),
    ...(manual?.warnings ?? []).map((note) => pick(note.text, language)),
  ];

  return (
    <>
      <View style={styles.statusRow}>
        <StatusBadge status={area.manualStatus} />
      </View>

      <PhotoGallery
        photos={manual?.photos ?? []}
        emptyLabel={strings.area.noPhotos}
        photoLabel={strings.photos.position}
      />

      <View style={styles.facts}>
        <Fact
          icon="alarm-outline"
          label={strings.area.deadline}
          value={manual?.deadline ? pick(manual.deadline, language) : strings.area.notSet}
        />
        <Fact
          icon="time-outline"
          label={strings.area.estimatedTime}
          value={
            manual?.estimatedMinutes
              ? strings.manual.minutes(manual.estimatedMinutes)
              : strings.area.notSet
          }
        />
      </View>

      {manual ? (
        <Text style={styles.summary} testID="manual-summary">
          {pick(manual.summary, language)}
        </Text>
      ) : (
        <NoticeBox
          tone="info"
          title={strings.area.scopeNoticeTitle}
          message={strings.area.scopeNotice}
        />
      )}

      {manual?.warnings.map((warning) => (
        <NoticeBox
          key={warning.id}
          title={strings.manual.warnings}
          message={pick(warning.text, language)}
        />
      ))}

      <Button
        label={readAloud.speaking ? strings.area.stop : strings.area.listen}
        variant="secondary"
        icon={readAloud.speaking ? 'stop-circle-outline' : 'volume-high-outline'}
        testID="listen"
        onPress={() => (readAloud.speaking ? readAloud.stop() : readAloud.speak(spoken, language))}
      />

      <Checklist
        title={strings.area.tasks}
        items={items}
        checkedIds={checkedIds}
        onToggle={toggle}
        renderItemExtra={(id) => {
          const photos = photosForStep(manual, id);
          return photos.length === 0 ? null : (
            <StepPhotos
              photos={photos}
              label={strings.photos.position}
              testID={`step-photos-${id}`}
            />
          );
        }}
      />

      {manual && manual.accessNotes.length > 0 ? (
        <Section title={strings.manual.accessNotes} icon="key-outline">
          <ManualNotes notes={manual.accessNotes} />
        </Section>
      ) : null}

      {schedulingNote ? (
        <Section title={strings.area.schedulingNote} icon="calendar-outline">
          <Text style={styles.noteText}>{schedulingNote}</Text>
        </Section>
      ) : null}

      {spanishMissing && !manual ? (
        <Text style={styles.footnote}>{strings.area.translationPending}</Text>
      ) : null}
      {spanishShown ? <Text style={styles.footnote}>{strings.area.machineTranslated}</Text> : null}

      <Button
        label={strings.issues.reportButton}
        variant="secondary"
        icon="alert-circle-outline"
        testID="report-problem"
        onPress={() =>
          router.push({
            pathname: '/issues/new',
            params: { propertyId: area.propertyId, areaId: area.id },
          })
        }
      />

      {role === 'supervisor' ? (
        <Button
          label={manual ? strings.manual.recordAnother : strings.manual.recordWalkthrough}
          icon="videocam-outline"
          testID="record-walkthrough"
          onPress={() =>
            router.push({
              pathname: '/walkthroughs/new',
              params: { propertyId: area.propertyId, areaId: area.id },
            })
          }
        />
      ) : null}
    </>
  );
}

function Fact({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <Card style={styles.fact}>
      <Icon name={icon} size={20} color={colors.brand} />
      <View style={styles.factTexts}>
        <Text style={styles.factLabel}>{label.toUpperCase()}</Text>
        <Text style={styles.factValue}>{value}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  statusRow: { marginTop: -spacing.md },
  facts: { flexDirection: 'row', gap: spacing.md },
  fact: { flex: 1, flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  factTexts: { flex: 1, gap: 2 },
  factLabel: { ...typography.label, fontSize: 11, color: colors.textSecondary },
  factValue: { ...typography.value, color: colors.text },
  summary: { ...typography.body, color: colors.text },
  footnote: { ...typography.caption, fontSize: 12, color: colors.textTertiary },
  noteText: { ...typography.caption, color: colors.textSecondary },
});
