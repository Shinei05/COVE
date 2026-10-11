import { Linking } from 'react-native';

export async function openWebLink(value: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('This link is not a valid web address.'); }
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Only HTTP and HTTPS web links can be opened.');
  await Linking.openURL(url.href);
}
