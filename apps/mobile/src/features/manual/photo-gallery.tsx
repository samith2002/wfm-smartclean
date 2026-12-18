import type { ManualPhoto } from '@wfm/shared';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { apiImageSource } from '@/api/client';
import { Icon } from '@/components/icon';
import { colors, radii, spacing, typography } from '@/theme/tokens';

export function photoSource(photo: ManualPhoto) {
  return apiImageSource(
    `/v1/walkthroughs/${encodeURIComponent(photo.walkthroughId)}/photos/${encodeURIComponent(photo.id)}`,
  );
}

/**
 * Reference photographs for an area, swiped sideways.
 * With `onRemove`, each photo gets a remove button (used while a manager edits a draft).
 */
export function PhotoGallery(props: {
  photos: readonly ManualPhoto[];
  emptyLabel: string;
  photoLabel: (position: number, total: number) => string;
  onRemove?: (photoId: string) => void;
  removeLabel?: string;
}) {
  const { photos } = props;
  if (photos.length === 0) {
    return (
      <View style={styles.empty} accessibilityLabel={props.emptyLabel}>
        <Icon name="images-outline" size={30} color={colors.textTertiary} />
        <Text style={styles.emptyText}>{props.emptyLabel}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
      testID="photo-gallery"
    >
      {photos.map((photo, index) => (
        <View key={photo.id} style={[styles.frame, photos.length === 1 && styles.frameSingle]}>
          <Image
            source={photoSource(photo)}
            style={styles.image}
            contentFit="cover"
            transition={150}
            accessibilityLabel={props.photoLabel(index + 1, photos.length)}
          />
          {props.onRemove ? (
            <Pressable
              onPress={() => props.onRemove?.(photo.id)}
              accessibilityRole="button"
              accessibilityLabel={props.removeLabel}
              hitSlop={8}
              style={styles.remove}
            >
              <Icon name="close" size={16} color={colors.onBrand} />
            </Pressable>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  empty: {
    height: 120,
    gap: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { ...typography.caption, color: colors.textSecondary },
  strip: { gap: spacing.md },
  frame: {
    width: 260,
    height: 190,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  frameSingle: { width: 340 },
  image: { width: '100%', height: '100%' },
  remove: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(16, 32, 28, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
