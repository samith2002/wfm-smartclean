/** Where walkthrough recordings are kept. The API never handles the video bytes itself. */
export interface MediaStorage {
  /** Opens a one-off upload and returns the URL the app PUTs the recording to. */
  createUploadSession(target: { objectPath: string; contentType: string }): Promise<string>;
  /** Size of a stored recording, or null if nothing has been uploaded at that path. */
  getObjectSize(objectPath: string): Promise<number | null>;
  /** The stored bytes, or null if nothing is stored at that path. Only for small objects such as photos. */
  download(objectPath: string): Promise<Uint8Array | null>;
  /** Address the AI model reads the recording from. */
  modelUri(objectPath: string): string;
}
