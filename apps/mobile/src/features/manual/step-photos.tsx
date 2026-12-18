import type { ManualPhoto } from '@wfm/shared';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/tokens';

import { photoSource } from './photo-gallery';

const THUMB = 96;

/** The photos attached to one step, shown under it for the worker. */
export function StepPhotos(props: {
  photos: readonly ManualPhoto[];
  label: (position: number, total: number) => string;
  testID?: string;
}) {
  if (props.photos.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
      testID={props.testID}
    >
      {props.photos.map((photo, index) => (
        <Image
          key={photo.id}
          source={photoSource(photo)}
          style={styles.thumb}
          contentFit="cover"
          transition={150}
          accessibilityLabel={props.label(index + 1, props.photos.length)}
        />
      ))}
    </ScrollView>
  );
}

/** Small photo tiles a manager taps to attach a photo to a step, or to take it off again. */
export function StepPhotoPicker(props: {
  photos: readonly ManualPhoto[];
  selectedIds: readonly string[];
  onToggle: (photoId: string) => void;
  attachLabel: (position: number) => string;
  detachLabel: (position: number) => string;
  testID?: string;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
      testID={props.testID}
    >
      {props.photos.map((photo, index) => {
        const selected = props.selectedIds.includes(photo.id);
        return (
          <Pressable
            key={photo.id}
            onPress={() => props.onToggle(photo.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={
              selected ? props.detachLabel(index + 1) : props.attachLabel(index + 1)
            }
            testID={props.testID ? `${props.testID}-${index}` : undefined}
            style={[styles.tile, selected && styles.tileSelected]}
          >
            <Image source={photoSource(photo)} style={styles.thumb} contentFit="cover" />
            <View style={[styles.mark, selected && styles.markSelected]}>
              {selected ? <Icon name="checkmark" size={14} color={colors.onBrand} /> : null}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { gap: spacing.sm, paddingVertical: spacing.xs },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  tile: {
    minWidth: MIN_TOUCH_TARGET,
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tileSelected: { borderColor: colors.brand },
  mark: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.onBrand,
    backgroundColor: 'rgba(16, 32, 28, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markSelected: { backgroundColor: colors.brand, borderColor: colors.brand },
});
