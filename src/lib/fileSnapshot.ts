/**
 * Copies a picked file into memory immediately.
 *
 * On Android Chrome a `File` chosen from the gallery is backed by a `content://`
 * URI. That grant is tied to the picker intent and can be revoked once the app
 * is backgrounded or the editor has been open for a while. Reading the file
 * later then throws:
 *   "The requested file could not be read, typically due to permission
 *    problems that have occurred after a reference to a file was acquired."
 *
 * Snapshotting the bytes while the grant is still valid removes that failure
 * mode: the editor, the compressor and the uploader only ever touch a
 * memory-backed File.
 */
export async function snapshotFile(file: File): Promise<File> {
  const bytes = await file.arrayBuffer();
  return new File([bytes], file.name || 'media', {
    type: file.type || 'application/octet-stream',
    lastModified: file.lastModified,
  });
}

export function isFilePermissionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /could not be read|permission problems|NotReadableError/i.test(error.message);
}
