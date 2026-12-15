import {
  MAX_WALKTHROUGH_PHOTOS,
  type PhotoContentType,
  photoContentTypeSchema,
  type WalkthroughContentType,
  walkthroughContentTypeSchema,
} from '@wfm/shared';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/** A video on the device, ready to upload. */
export type Recording = Readonly<{
  uri: string;
  contentType: WalkthroughContentType;
  sizeBytes: number;
  durationSeconds: number | null;
}>;

/** A reference photo on the device, ready to upload. */
export type Photo = Readonly<{ uri: string; contentType: PhotoContentType; sizeBytes: number }>;

export type PickResult<Value> =
  | { kind: 'picked'; value: Value }
  | { kind: 'cancelled' }
  | { kind: 'permission_denied' }
  | { kind: 'unsupported' };

/** Recordings longer than this are refused by the camera so uploads stay a workable size. */
const MAX_RECORDING_SECONDS = 600;

const VIDEO_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['videos'],
  videoMaxDuration: MAX_RECORDING_SECONDS,
  allowsMultipleSelection: false,
};

/** Photos are re-encoded as JPEG at reduced quality: plenty for reference, quick to upload. */
const PHOTO_OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };

function sizeOf(asset: ImagePicker.ImagePickerAsset): number {
  return asset.fileSize ?? new File(asset.uri).size ?? 0;
}

function toRecording(asset: ImagePicker.ImagePickerAsset): Recording | null {
  const contentType = walkthroughContentTypeSchema.safeParse(asset.mimeType);
  const sizeBytes = sizeOf(asset);
  if (!contentType.success || sizeBytes <= 0) return null;
  return {
    uri: asset.uri,
    contentType: contentType.data,
    sizeBytes,
    // The picker reports milliseconds.
    durationSeconds: asset.duration ? Math.round(asset.duration / 1000) : null,
  };
}

function toPhoto(asset: ImagePicker.ImagePickerAsset): Photo | null {
  const contentType = photoContentTypeSchema.safeParse(asset.mimeType);
  const sizeBytes = sizeOf(asset);
  if (!contentType.success || sizeBytes <= 0) return null;
  return { uri: asset.uri, contentType: contentType.data, sizeBytes };
}

function videoResult(result: ImagePicker.ImagePickerResult): PickResult<Recording> {
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return { kind: 'cancelled' };
  const recording = toRecording(asset);
  return recording ? { kind: 'picked', value: recording } : { kind: 'unsupported' };
}

function photoResult(result: ImagePicker.ImagePickerResult): PickResult<Photo[]> {
  if (result.canceled) return { kind: 'cancelled' };
  const photos = result.assets.map(toPhoto).filter((photo) => photo !== null);
  return photos.length > 0 ? { kind: 'picked', value: photos } : { kind: 'unsupported' };
}

async function cameraAllowed(): Promise<boolean> {
  return (await ImagePicker.requestCameraPermissionsAsync()).granted;
}

/** Opens the camera to record a walkthrough video. */
export async function recordVideo(): Promise<PickResult<Recording>> {
  if (!(await cameraAllowed())) return { kind: 'permission_denied' };
  return videoResult(await ImagePicker.launchCameraAsync(VIDEO_OPTIONS));
}

/** Lets the supervisor choose a video already on the device. */
export async function chooseVideo(): Promise<PickResult<Recording>> {
  return videoResult(await ImagePicker.launchImageLibraryAsync(VIDEO_OPTIONS));
}

/** Opens the camera to take one reference photo. */
export async function takePhoto(): Promise<PickResult<Photo[]>> {
  if (!(await cameraAllowed())) return { kind: 'permission_denied' };
  return photoResult(await ImagePicker.launchCameraAsync(PHOTO_OPTIONS));
}

/** Lets the supervisor choose up to `limit` photos already on the device. */
export async function choosePhotos(limit: number): Promise<PickResult<Photo[]>> {
  const selectionLimit = Math.min(limit, MAX_WALKTHROUGH_PHOTOS);
  return photoResult(
    await ImagePicker.launchImageLibraryAsync({
      ...PHOTO_OPTIONS,
      allowsMultipleSelection: selectionLimit > 1,
      selectionLimit,
    }),
  );
}
