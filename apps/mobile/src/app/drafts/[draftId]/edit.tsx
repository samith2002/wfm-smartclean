import type { EditDraftRequest, GetDraftResponse, Language } from '@wfm/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDraft, useEditDraft } from '@/api/queries';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { NoticeBox } from '@/components/notice-box';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { TextField } from '@/components/text-field';
import { PhotoGallery } from '@/features/manual/photo-gallery';
import { StepPhotoPicker } from '@/features/manual/step-photos';
import { useSession } from '@/session/session-context';
import { colors, MIN_TOUCH_TARGET, spacing, typography } from '@/theme/tokens';

type NoteEdit = EditDraftRequest['warnings'][number];

/** The form's working copy. Numbers stay as typed text until the form is saved. */
type Form = {
  summary: string;
  minutes: string;
  deadline: string;
  steps: EditDraftRequest['steps'];
  warnings: NoteEdit[];
  accessNotes: NoteEdit[];
  photoIds: string[];
};

function toForm({ content }: GetDraftResponse['draft'], language: Language): Form {
  const notes = (items: typeof content.warnings): NoteEdit[] =>
    items.map((note) => ({ id: note.id, text: note.text[language] }));
  return {
    summary: content.summary[language],
    minutes: content.estimatedMinutes === null ? '' : String(content.estimatedMinutes),
    deadline: content.deadline?.[language] ?? '',
    steps: content.steps.map((step) => ({
      id: step.id,
      title: step.title[language],
      detail: step.detail[language],
      photoIds: step.photoIds,
    })),
    warnings: notes(content.warnings),
    accessNotes: notes(content.accessNotes),
    photoIds: content.photos.map((photo) => photo.id),
  };
}

/** Builds the request, or returns null if a required text is empty or the minutes are not a number. */
function toRequest(form: Form, language: Language): EditDraftRequest | null {
  const minutes = form.minutes.trim() === '' ? null : Number(form.minutes);
  const texts = [
    form.summary,
    ...form.steps.flatMap((step) => [step.title, step.detail]),
    ...[...form.warnings, ...form.accessNotes].map((note) => note.text),
  ];
  if (texts.some((text) => text.trim() === '')) return null;
  if (minutes !== null && (!Number.isInteger(minutes) || minutes <= 0)) return null;
  return {
    language,
    summary: form.summary,
    estimatedMinutes: minutes,
    deadline: form.deadline.trim() === '' ? null : form.deadline,
    steps: form.steps,
    warnings: form.warnings,
    accessNotes: form.accessNotes,
    photoIds: form.photoIds,
  };
}

/** Manager edits a draft's wording, or removes steps, notes and photos, before publishing. */
export default function DraftEditScreen() {
  const { draftId } = useLocalSearchParams<{ draftId: string }>();
  const { strings } = useSession();
  const query = useDraft(draftId);

  return (
    <QueryStateScreen title={strings.edit.title} query={query}>
      {(data) => <DraftEditForm data={data} />}
    </QueryStateScreen>
  );
}

/** Shows the plain page frame while the draft loads; the form brings its own frame with a footer. */
function QueryStateScreen(props: {
  title: string;
  query: ReturnType<typeof useDraft>;
  children: (data: GetDraftResponse) => ReactNode;
}) {
  if (props.query.data) return <>{props.children(props.query.data)}</>;
  return (
    <Screen title={props.title}>
      <QueryState query={props.query}>{() => null}</QueryState>
    </Screen>
  );
}

function DraftEditForm({ data }: { data: GetDraftResponse }) {
  const { draft } = data;
  const { strings, language } = useSession();
  // The form edits one language; it is fixed when the screen opens so a switch cannot mix them.
  const [editLanguage] = useState(language);
  const [form, setForm] = useState(() => toForm(draft, editLanguage));
  const [incomplete, setIncomplete] = useState(false);
  const save = useEditDraft(draft.id);

  const update = (patch: Partial<Form>) => setForm((current) => ({ ...current, ...patch }));
  const editStep = (id: string, patch: Partial<Form['steps'][number]>) =>
    update({ steps: form.steps.map((step) => (step.id === id ? { ...step, ...patch } : step)) });
  const toggleStepPhoto = (stepId: string, photoId: string) =>
    update({
      steps: form.steps.map((step) =>
        step.id !== stepId
          ? step
          : {
              ...step,
              photoIds: step.photoIds.includes(photoId)
                ? step.photoIds.filter((id) => id !== photoId)
                : [...step.photoIds, photoId],
            },
      ),
    });
  const editNote = (key: 'warnings' | 'accessNotes', id: string, text: string) =>
    update({ [key]: form[key].map((note) => (note.id === id ? { ...note, text } : note)) });

  const submit = () => {
    const request = toRequest(form, editLanguage);
    setIncomplete(request === null);
    if (request) save.mutate(request, { onSuccess: () => router.back() });
  };

  const noteSection = (key: 'warnings' | 'accessNotes', title: string) =>
    form[key].length === 0 ? null : (
      <Section title={title} icon={key === 'warnings' ? 'warning-outline' : 'key-outline'}>
        {form[key].map((note) => (
          <View key={note.id} style={styles.item}>
            <View style={styles.itemField}>
              <TextField
                label={strings.edit.noteText}
                value={note.text}
                multiline
                onChangeText={(text) => editNote(key, note.id, text)}
              />
            </View>
            <RemoveButton
              label={strings.edit.removeNote}
              onPress={() => update({ [key]: form[key].filter((item) => item.id !== note.id) })}
            />
          </View>
        ))}
      </Section>
    );

  return (
    <Screen
      title={strings.edit.title}
      breadcrumb={[data.property.name, data.department.name, data.area.name]}
      footer={
        <Button
          label={strings.edit.save}
          icon="save-outline"
          busy={save.isPending}
          testID="save-draft"
          onPress={submit}
        />
      }
    >
      <NoticeBox
        tone="info"
        title={strings.edit.title}
        message={strings.edit.hint(strings.edit.languageName[editLanguage])}
      />
      {incomplete ? (
        <NoticeBox title={strings.edit.title} message={strings.edit.incomplete} />
      ) : null}
      {save.isError ? <NoticeBox title={strings.edit.title} message={strings.edit.failed} /> : null}

      <Section title={strings.edit.summary} icon="reader-outline">
        <TextField
          label={strings.edit.summary}
          value={form.summary}
          multiline
          testID="edit-summary"
          onChangeText={(summary) => update({ summary })}
        />
        <TextField
          label={strings.edit.minutes}
          value={form.minutes}
          numeric
          placeholder={strings.edit.optional}
          testID="edit-minutes"
          onChangeText={(minutes) => update({ minutes })}
        />
        <TextField
          label={strings.edit.deadline}
          value={form.deadline}
          placeholder={strings.edit.optional}
          onChangeText={(deadline) => update({ deadline })}
        />
      </Section>

      {form.steps.map((step, index) => (
        <Section key={step.id} title={`${strings.edit.stepTitle} ${index + 1}`} icon="list-outline">
          <TextField
            label={strings.edit.stepTitle}
            value={step.title}
            testID={`edit-step-title-${index}`}
            onChangeText={(title) => editStep(step.id, { title })}
          />
          <TextField
            label={strings.edit.stepDetail}
            value={step.detail}
            multiline
            onChangeText={(detail) => editStep(step.id, { detail })}
          />
          {draft.content.photos.some((photo) => form.photoIds.includes(photo.id)) ? (
            <View style={styles.item}>
              <Text style={styles.photoLabel}>{strings.photos.stepPhotos}</Text>
              <StepPhotoPicker
                photos={draft.content.photos.filter((photo) => form.photoIds.includes(photo.id))}
                selectedIds={step.photoIds}
                onToggle={(photoId) => toggleStepPhoto(step.id, photoId)}
                attachLabel={strings.photos.attach}
                detachLabel={strings.photos.detach}
                testID={`step-photo-picker-${index}`}
              />
            </View>
          ) : null}
          <RemoveButton
            label={strings.edit.removeStep}
            testID={`remove-step-${index}`}
            onPress={() => update({ steps: form.steps.filter((item) => item.id !== step.id) })}
          />
        </Section>
      ))}

      {noteSection('warnings', strings.manual.warnings)}
      {noteSection('accessNotes', strings.manual.accessNotes)}

      {form.photoIds.length > 0 ? (
        <Section title={strings.photos.title} icon="images-outline">
          <PhotoGallery
            photos={draft.content.photos.filter((photo) => form.photoIds.includes(photo.id))}
            emptyLabel={strings.area.noPhotos}
            photoLabel={strings.photos.position}
            removeLabel={strings.photos.remove}
            onRemove={(photoId) =>
              update({
                photoIds: form.photoIds.filter((id) => id !== photoId),
                // A removed photo also leaves any step it was attached to.
                steps: form.steps.map((step) => ({
                  ...step,
                  photoIds: step.photoIds.filter((id) => id !== photoId),
                })),
              })
            }
          />
        </Section>
      ) : null}
    </Screen>
  );
}

function RemoveButton(props: { label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      testID={props.testID}
      style={styles.remove}
    >
      <Icon name="trash-outline" size={18} color={colors.danger} />
      <Text style={styles.removeText}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { gap: spacing.xs },
  itemField: { flex: 1 },
  remove: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  removeText: { ...typography.caption, fontWeight: '600', color: colors.danger },
  photoLabel: { ...typography.label, color: colors.textSecondary },
});
