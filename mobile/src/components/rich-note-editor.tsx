import { useMemo } from 'react';
import { WebView } from 'react-native-webview';
import { View } from 'react-native';
import fonts from '@/design/note-fonts.json';
import { buildNoteEditorDocument } from '@/lib/note-editor-document';

// Markup is rebuilt inside the isolated WebView. The CSP, attribute
// allowlist, and navigation restrictions remain in place while editing.
export function RichNoteEditor({ initialHtml, onChange, disabled = false }: { initialHtml: string; onChange: (html: string) => void; disabled?: boolean }) {
  const source = useMemo(() => ({ html: buildNoteEditorDocument(initialHtml, fonts.regular, fonts.semibold) }), [initialHtml]);
  return <View style={{ flex: 1, minHeight: 180, backgroundColor: '#ffffff' }} pointerEvents={disabled ? 'none' : 'auto'}>
    <WebView style={{ flex: 1, backgroundColor: '#ffffff' }} source={source} originWhitelist={['*']} onShouldStartLoadWithRequest={request => request.url === 'about:blank'} javaScriptEnabled domStorageEnabled={false} allowFileAccess={false} allowUniversalAccessFromFileURLs={false} mixedContentMode="never" onMessage={event => { try { const data = JSON.parse(event.nativeEvent.data) as { html?: unknown }; if (typeof data.html === 'string' && data.html.length <= 500000) onChange(data.html); } catch { /* Ignore malformed editor messages. */ } }} />
  </View>;
}
