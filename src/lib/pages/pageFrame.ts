/**
 * Every page is hostile: it may hold text from someone else's email, and the daemon has no login.
 * Three walls: the sandbox (an opaque origin), the policy below, and `frame-src 'none'` in index.html,
 * which is what stops the frame navigating itself to an address with the page's contents in it.
 * WebRTC and `<link rel=preconnect>` obey no CSP. The Mac app blocks both natively (PageContainment.swift);
 * a browser cannot, so there the page's scripts never run and its live tags are neutralized.
 */
export const PAGE_SANDBOX = 'allow-scripts';

const POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'";

/** Scroll is kept in `window.name`, which outlives a reload, so the parent never has to listen to the page. */
const HELPER = `(() => {
  const y = Number(window.name) || 0;
  let settled = false;
  const restore = () => { if (!settled) window.scrollTo(0, y); };
  const settle = () => { settled = true; };
  document.addEventListener('DOMContentLoaded', restore);
  window.addEventListener('load', () => { restore(); setTimeout(settle, 100); });
  for (const type of ['wheel', 'touchstart', 'keydown', 'mousedown']) window.addEventListener(type, settle, { capture: true, passive: true });
  window.addEventListener('scroll', () => { if (settled) window.name = String(Math.round(window.scrollY)); }, { passive: true });
  document.addEventListener('click', (e) => {
    const link = e.composedPath().find((n) => n instanceof Element && n.hasAttribute('href'));
    if (link && !link.getAttribute('href').trim().startsWith('#')) e.preventDefault();
  }, true);
})();`;

export interface PageMode {
  scripts: boolean;
  nonce?: string;
}

function newNonce(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Goes before the page's first byte, so nothing in the page can precede or replace it; the first `<base>` wins. */
export function pagePrefix({ scripts, nonce = newNonce() }: PageMode): string {
  const scriptSource = scripts ? "'unsafe-inline'" : `'nonce-${nonce}'`;
  return '<!doctype html><meta charset="utf-8">'
    + `<meta http-equiv="Content-Security-Policy" content="${POLICY}; script-src ${scriptSource}">`
    + '<base href="about:srcdoc">'
    + `<script${scripts ? '' : ` nonce="${nonce}"`}>${HELPER}</script>`;
}

/**
 * Works on the text, not a parsed tree: a tree can change meaning when it is serialized and parsed again.
 * No live tag can start without these literal characters. `<?` opens a comment that ends at the next `>`.
 */
function neutralize(html: string): string {
  return html
    .replace(/<(link|meta|base)(?=[\s/>])/gi, '<?$1')
    .replace(/<(\/?)(iframe|frame|frameset|object|embed|noscript)(?=[\s/>])/gi, '<$1x-$2');
}

export function buildPageDocument(html: string, mode: PageMode): string {
  const text = html.replace(/^\uFEFF/, '');
  return pagePrefix(mode) + (mode.scripts ? text : neutralize(text));
}

export function pageHasScripts(html: string): boolean {
  return /<script[\s/>]|<[^>]+\son[a-z]+\s*=/i.test(html);
}
