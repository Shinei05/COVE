import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { openWebLink } from './urls';

export type TemporaryFile = { name: string; uri: string; size: number; ext: string };
const allowed = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'txt', 'md', 'zip', 'png', 'jpg', 'jpeg', 'key']);
export async function pickFiles(): Promise<TemporaryFile[]> {
  const result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
  if (result.canceled) return [];
  return result.assets.map(asset => {
    const ext = asset.name.split('.').pop()?.toLowerCase() ?? '';
    if (!allowed.has(ext)) throw new Error(`${asset.name}: choose a document, image or ZIP archive supported by Cove.`);
    if ((asset.size ?? 0) > 50 * 1024 * 1024) throw new Error('Choose files smaller than 50 MB.');
    return { name: asset.name, uri: asset.uri, size: asset.size ?? 0, ext };
  });
}
export async function shareFile(uri?: string, remoteUrl?: string) {
  if (uri) {
    if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
    await Sharing.shareAsync(uri);
  } else if (remoteUrl && /^https?:\/\//i.test(remoteUrl)) await openWebLink(remoteUrl);
  else throw new Error('The file itself is unavailable. Cove currently saves file details only; choose it again on this device.');
}
export function formatBytes(bytes: number) {
  if (!bytes) return '0 KB';
  const index = Math.min(3, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${['B', 'KB', 'MB', 'GB'][index]}`;
}
