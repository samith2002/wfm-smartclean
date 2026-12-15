import { MAX_WALKTHROUGH_PHOTOS } from '@wfm/shared';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useArea } from '@/api/queries';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { NoticeBox } from '@/components/notice-box';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { formatBytes } from '@/features/manual/format';
import {
  choosePhotos,
  chooseVideo,
  type Photo,
  type PickResult,
  type Recording,
  recordVideo,
  takePhoto,
} from '@/features/walkthrough/pick-recording';
import { useWalkthroughUpload } from '@/features/walkthrough/use-walkthrough-upload';
import { useSession } from '@/session/session-context';
import { colors, radii, spacing, typography } from '@/theme/tokens';

type PickProblem = 'permission_denied' | 'unsupported';

/** Screen 6: a supervisor records or chooses a walkthrough video for one area and uploads it. */
export default function WalkthroughCaptureScreen() {
  const { propertyId, areaId } = useLocalSearchParams<{ propertyId: string; areaId: string }>();
  const { strings } = useSession();
  const query = useArea(propertyId, areaId);
  const upload = useWalkthroughUpload();
  const [recording, setRecording] = useState<Recording | null>(null);
  const [photos, setPhotos] = useState<readonly Photo[]>([]);
  const [problem, setProblem] = useState<PickProblem | null>(null);

  /** Runs a picker and hands a successful result to `onPicked`; reports problems on screen. */
  const pickWith = async <Value,>(
    picker: () => Promise<PickResult<Value>>,
    onPicked: (value: Value) => void,
  ) => {
    const result = await picker();
    if (result.kind === 'cancelled') return;
    if (result.kind === 'picked') {
      onPicked(result.value);
      setProblem(null);
      upload.reset();
    } else {
      setProblem(result.kind);
    }
  };

  const photoSlots = MAX_WALKTHROUGH_PHOTOS - photos.length;
  const addPhotos = (added: Photo[]) =>
    setPhotos((current) => [...current, ...added].slice(0, MAX_WALKTHROUGH_PHOTOS));

  const startUpload = () => {
    if (!recording) return;
    upload.mutate(
      { propertyId, areaId, recording, photos },
      {
        onSuccess: (walkthroughId) =>
          router.replace({ pathname: '/walkthroughs/[walkthroughId]', params: { walkthroughId } }),
      },
    );
  };

  const busy = upload.isPending;
  const percent = Math.round(upload.progress * 100);
  const problemText: Record<PickProblem, string> = {
    permission_denied: strings.capture.permissionDenied,
    unsupported: strings.capture.unsupported,
  };

  return (
    <Screen
      title={strings.capture.title}
      breadcrumb={
        query.data
          ? [query.data.property.name, query.data.department.name, query.data.area.name]
          : []
      }
      footer={
        <>
          {busy ? (
            <View style={styles.progress}>
              <View
                style={styles.track}
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: percent }}
              >
                <View style={[styles.fill, { width: `${percent}%` }]} />
              </View>
              <Text style={styles.progressText} testID="upload-progress">
                {strings.capture.uploading(percent)}
              </Text>
            </View>
          ) : null}
          <Button
            label={strings.capture.upload}
            icon="cloud-upload-outline"
            disabled={!recording}
            busy={busy}
            testID="upload-video"
            onPress={startUpload}
          />
        </>
      }
    >
      <QueryState query={query}>
        {({ area }) => (
          <>
            <NoticeBox
              tone="info"
              title={strings.capture.languageTip}
              message={strings.capture.intro}
            />

            {problem ? (
              <NoticeBox title={strings.capture.title} message={problemText[problem]} />
            ) : null}
            {upload.isError ? (
              <NoticeBox title={strings.capture.title} message={strings.capture.uploadFailed} />
            ) : null}

            <Section title={strings.capture.video} icon="videocam-outline">
              {recording ? (
                <View style={styles.selected} testID="selected-video">
                  <Icon name="checkmark-circle" size={22} color={colors.success} />
                  <View style={styles.selectedTexts}>
                    <Text style={styles.selectedTitle}>{strings.capture.selected}</Text>
                    <Text style={styles.selectedMeta}>
                      {[
                        recording.durationSeconds === null
                          ? null
                          : strings.capture.duration(recording.durationSeconds),
                        formatBytes(recording.sizeBytes),
                      ]
                        .filter((part) => part !== null)
                        .join(' · ')}
                    </Text>
                  </View>
                </View>
              ) : null}
              <View style={styles.actions}>
                <View style={styles.action}>
                  <Button
                    label={strings.capture.record}
                    variant="secondary"
                    icon="videocam-outline"
                    disabled={busy}
                    testID="record-video"
                    onPress={() => void pickWith(recordVideo, setRecording)}
                  />
                </View>
                <View style={styles.action}>
                  <Button
                    label={strings.capture.choose}
                    variant="secondary"
                    icon="folder-open-outline"
                    disabled={busy}
                    testID="choose-video"
                    onPress={() => void pickWith(chooseVideo, setRecording)}
                  />
                </View>
              </View>
            </Section>

            <Section
              title={strings.photos.title}
              icon="images-outline"
              hint={strings.photos.hint(MAX_WALKTHROUGH_PHOTOS)}
            >
              {photos.length > 0 ? (
                <View style={styles.thumbs} testID="selected-photos">
                  {photos.map((photo) => (
                    <View key={photo.uri} style={styles.thumb}>
                      <Image
                        source={{ uri: photo.uri }}
                        style={styles.thumbImage}
                        contentFit="cover"
                      />
                      <Pressable
                        onPress={() =>
                          setPhotos((current) => current.filter((item) => item.uri !== photo.uri))
                        }
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel={strings.photos.remove}
                        hitSlop={8}
                        style={styles.thumbRemove}
                      >
                        <Icon name="close" size={14} color={colors.onBrand} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={styles.actions}>
                <View style={styles.action}>
                  <Button
                    label={strings.photos.take}
                    variant="secondary"
                    icon="camera-outline"
                    disabled={busy || photoSlots === 0}
                    testID="take-photo"
                    onPress={() => void pickWith(takePhoto, addPhotos)}
                  />
                </View>
                <View style={styles.action}>
                  <Button
                    label={strings.photos.choose}
                    variant="secondary"
                    icon="images-outline"
                    disabled={busy || photoSlots === 0}
                    testID="choose-photos"
                    onPress={() => void pickWith(() => choosePhotos(photoSlots), addPhotos)}
                  />
                </View>
              </View>
            </Section>

            <Section title={strings.capture.scopeTitle} icon="document-text-outline">
              {area.scopeLines.map((line) => (
                <View key={line.id} style={styles.scopeRow}>
                  <View style={styles.bullet} />
                  <Text style={styles.scopeLine}>{line.text}</Text>
                </View>
              ))}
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
  selected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.successBackground,
  },
  selectedTexts: { flex: 1 },
  selectedTitle: { ...typography.bodyStrong, color: colors.text },
  selectedMeta: { ...typography.caption, color: colors.textSecondary },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  thumb: { width: 72, height: 72, borderRadius: radii.md, overflow: 'hidden' },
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
  progress: { gap: spacing.xs },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.brand },
  progressText: { ...typography.caption, color: colors.textSecondary },
  scopeRow: { flexDirection: 'row', gap: spacing.md },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    backgroundColor: colors.textTertiary,
  },
  scopeLine: { ...typography.caption, flex: 1, color: colors.textSecondary },
});
