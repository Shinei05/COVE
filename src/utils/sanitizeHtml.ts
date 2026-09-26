const ALLOWED = new Set(['p', 'div', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li',
  'blockquote', 'strong', 'b', 'em', 'i', 'u', 's', 'code', 'pre', 'a', 'span', 'table', 'thead',
  'tbody', 'tr', 'th', 'td']);
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'input',
  'button', 'textarea', 'select', 'link', 'meta', 'base', 'template']);

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Rebuild rich text from an allowlist so scripts, event handlers, styles and unsafe URLs never enter the editor. */
export function sanitizeHtml(html: string): string {
  const source = new DOMParser().parseFromString(html, 'text/html');
  const output = document.createElement('div');
  const copy = (node: Node, parent: Node) => {
    if (node.nodeType === Node.TEXT_NODE) { parent.appendChild(document.createTextNode(node.textContent ?? '')); return; }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as Element;
    const tag = element.tagName.toLowerCase();
    if (DROP.has(tag)) return;
    const target = ALLOWED.has(tag) ? document.createElement(tag) : parent;
    if (target !== parent) {
      if (tag === 'a') {
        const href = element.getAttribute('href');
        if (href) {
          try {
            const url = new URL(href, window.location.origin);
            if (['http:', 'https:', 'mailto:'].includes(url.protocol)) {
              (target as HTMLAnchorElement).href = url.href;
              (target as HTMLAnchorElement).rel = 'noopener noreferrer';
            }
          } catch { /* discard invalid link */ }
        }
      }
      parent.appendChild(target);
    }
    element.childNodes.forEach((child) => copy(child, target));
  };
  source.body.childNodes.forEach((child) => copy(child, output));
  return output.innerHTML;
}
