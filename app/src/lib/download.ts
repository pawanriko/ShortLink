/**
 * Cross-platform file download / share.
 * - Web: anchor download of a data URL (CSV text or PNG base64).
 * - Native: write the file with expo-file-system (legacy API, SDK 58)
 *   and open the system share sheet with expo-sharing.
 */
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';

export async function downloadTextFile(filename: string, text: string, mime = 'text/csv'): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([text], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const FileSystem = await import('expo-file-system/legacy');
  const uri = `${FileSystem.documentDirectory ?? FileSystem.cacheDirectory ?? ''}${filename}`;
  await FileSystem.writeAsStringAsync(uri, text, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: filename });
  }
}

export async function downloadPng(filename: string, base64: string): Promise<void> {
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = `data:image/png;base64,${base64}`;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  const FileSystem = await import('expo-file-system/legacy');
  const uri = `${FileSystem.documentDirectory ?? FileSystem.cacheDirectory ?? ''}${filename}`;
  await FileSystem.writeAsStringAsync(uri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: filename });
  }
}
