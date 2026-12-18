import { File } from 'expo-file-system';

/** A local file and the one-off storage URL it is sent to. */
export type Upload = Readonly<{ uri: string; contentType: string; sizeBytes: number; url: string }>;

/** PUTs one file straight to storage, reporting how many of its bytes have been sent. */
export async function putFile(
  upload: Upload,
  onBytesSent: (bytes: number) => void = () => undefined,
): Promise<boolean> {
  const result = await new File(upload.uri).upload(upload.url, {
    httpMethod: 'PUT',
    mimeType: upload.contentType,
    headers: { 'Content-Type': upload.contentType },
    sessionType: 'foreground',
    onProgress: ({ bytesSent }) => onBytesSent(bytesSent),
  });
  return result.status >= 200 && result.status < 300;
}
