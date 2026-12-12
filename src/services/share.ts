import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

/**
 * Writes text to a cache file and opens the native share sheet so the user
 * can save it to Files, AirDrop it, etc. Nothing is uploaded by the app.
 */
export async function shareTextFile(fileName: string, contents: string, mimeType: string): Promise<void> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(contents);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
  } else {
    await Share.share({ message: contents, title: fileName });
  }
}

export async function shareText(message: string, title?: string): Promise<void> {
  await Share.share({ message, title });
}
