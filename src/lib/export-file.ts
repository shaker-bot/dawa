/**
 * Hands the export to the person as a JSON file. On the web that is a download. On iOS and Android
 * it is a file in the share sheet, so they can save it to Files, mail it, or open it elsewhere.
 * The file is not uploaded anywhere by Dawa.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { type CareExport, careExportFilename, serializeCareExport } from './export';

/** Saves or shares the export. Resolves when the download starts or the share sheet closes, including when it is dismissed. */
export async function deliverCareExport(doc: CareExport, label?: string): Promise<void> {
  const filename = careExportFilename(new Date(doc.exportedAt), label);
  const contents = serializeCareExport(doc);
  if (Platform.OS === 'web') {
    downloadJson(filename, contents);
    return;
  }
  await shareJson(filename, contents);
}

function downloadJson(filename: string, contents: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') {
    throw new Error('Open Dawa in a browser to download the file.');
  }
  const blob = new Blob([contents], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

async function shareJson(filename: string, contents: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('This device has no way to share a file.');
  }
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(contents);
  try {
    await Sharing.shareAsync(file.uri, {
      dialogTitle: 'Export Dawa data',
      // On iOS a MIME type is appended to the name, which would make "file.json.json".
      // The .json name is enough there. Android needs the type so other apps can open it.
      ...(Platform.OS === 'android' ? { mimeType: 'application/json' } : {}),
    });
  } catch (error) {
    if (isShareDismissed(error)) return;
    throw error;
  }
}

/** The share sheet rejects on some platforms when the person closes it without picking an app. */
function isShareDismissed(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /cancel|dismiss|did not share/i.test(message);
}
