import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useArea } from '@/api/queries';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { NoticeBox } from '@/components/notice-box';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { TextField } from '@/components/text-field';
import { useCreateIssue } from '@/features/issues/use-create-issue';
import {
  choosePhotos,
  type Photo,
  type PickResult,
  takePhoto,
} from '@/features/walkthrough/pick-recording';
import { useSession } from '@/session/session-context';
import { colors, radii, spacing } from '@/theme/tokens';

type PickProblem = 'permission_denied' | 'unsupported';

/** A worker reports a problem in one area: a note and, if they like, one photo. */
export default function ReportProblemScreen() {
  const { propertyId, areaId } = useLocalSearchParams<{ propertyId: string; areaId: string }>();
  const { strings } = useSession();
  const query = useArea(propertyId, areaId);
  const create = useCreateIssue();
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [problem, setProblem] = useState<PickProblem | null>(null);
  const [noteMissing, setNoteMissing] = useState(false);

  const pick = async (picker: () => Promise<PickResult<Photo[]>>) => {
    const result = await picker();
    if (result.kind === 'cancelled') return;
    if (result.kind === 'picked') {
      setPhoto(result.value[0] ?? null);
      setProblem(null);
    } else {
      setProblem(result.kind);
    }
  };

  const send = () => {
    const trimmed = note.trim();
    setNoteMissing(trimmed === '');
    if (trimmed === '') return;
    create.mutate({ propertyId, areaId, note: trimmed, photo });
  };

  const breadcrumb = query.data
    ? [query.data.property.name, query.data.department.name, query.data.area.name]
    : [];

  if (create.isSuccess) {
    return (
      <Screen
        title={strings.issues.reportTitle}
        breadcrumb={breadcrumb}
        footer={
          <Button
            label={strings.issues.done}
            icon="checkmark-outline"
            testID="report-done"
            onPress={() => router.back()}
          />
        }
      >
        <NoticeBox
          tone="info"
          title={strings.issues.sentTitle}
          message={
            create.data.photoSent
              ? strings.issues.sentMessage
              : `${strings.issues.sentMessage} ${strings.issues.photoNotSent}`
          }
        />
      </Screen>
    );
  }

  const problemText: Record<PickProblem, string> = {
    permission_denied: strings.issues.permissionDenied,
    unsupported: strings.issues.unsupported,
  };

  return (
    <Screen
      title={strings.issues.reportTitle}
      subtitle={strings.issues.reportHint}
      breadcrumb={breadcrumb}
      footer={
        <Button
          label={strings.issues.send}
          icon="send-outline"
          busy={create.isPending}
          testID="send-report"
          onPress={send}
        />
      }
    >
      <QueryState query={query}>
        {() => (
          <>
            {noteMissing ? (
              <NoticeBox title={strings.issues.reportTitle} message={strings.issues.noteRequired} />
            ) : null}
            {problem ? (
              <NoticeBox title={strings.issues.reportTitle} message={problemText[problem]} />
            ) : null}
            {create.isError ? (
              <NoticeBox title={strings.issues.reportTitle} message={strings.issues.failed} />
            ) : null}

            <Section title={strings.issues.noteLabel} icon="alert-circle-outline">
              <TextField
                label={strings.issues.noteLabel}
                value={note}
                multiline
                maxLength={1000}
                placeholder={strings.issues.notePlaceholder}
                testID="issue-note"
                onChangeText={setNote}
              />
            </Section>

            <Section title={strings.photos.title} icon="images-outline">
              {photo ? (
                <View style={styles.thumb} testID="issue-photo">
                  <Image source={{ uri: photo.uri }} style={styles.thumbImage} contentFit="cover" />
                  <Pressable
                    onPress={() => setPhoto(null)}
                    disabled={create.isPending}
                    accessibilityRole="button"
                    accessibilityLabel={strings.issues.removePhoto}
                    hitSlop={8}
                    style={styles.thumbRemove}
                  >
                    <Icon name="close" size={14} color={colors.onBrand} />
                  </Pressable>
                </View>
              ) : null}
              <View style={styles.actions}>
                <View style={styles.action}>
                  <Button
                    label={strings.issues.takePhoto}
                    variant="secondary"
                    icon="camera-outline"
                    disabled={create.isPending}
                    testID="issue-take-photo"
                    onPress={() => void pick(takePhoto)}
                  />
                </View>
                <View style={styles.action}>
                  <Button
                    label={strings.issues.choosePhoto}
                    variant="secondary"
                    icon="images-outline"
                    disabled={create.isPending}
                    testID="issue-choose-photo"
                    onPress={() => void pick(() => choosePhotos(1))}
                  />
                </View>
              </View>
            </Section>
          </>
        )}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  thumb: { width: 120, height: 120, borderRadius: radii.md, overflow: 'hidden' },
  thumbImage: { width: '100%', height: '100%' },
  thumbRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(16, 32, 28, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
