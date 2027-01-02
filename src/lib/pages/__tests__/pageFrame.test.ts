// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ATTACKS } from './attacks';
import { PAGE_SANDBOX, buildPageDocument, pageHasScripts, pagePrefix } from '../pageFrame';

const policyOf = (doc: string): string => {
  const parsed = new DOMParser().parseFromString(doc, 'text/html');
  return parsed.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? '';
};
const live = (html: string, scripts = false) => new DOMParser().parseFromString(buildPageDocument(html, { scripts }), 'text/html');

describe('the frame a page is shown in', () => {
  it('may run scripts and nothing else', () => {
    expect(PAGE_SANDBOX).toBe('allow-scripts');
  });

  it('puts OmniFex\'s policy ahead of every byte of the page', () => {
    const doc = buildPageDocument('\uFEFF<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src *">', { scripts: true });
    expect(doc.startsWith('<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy"')).toBe(true);
    expect(policyOf(doc)).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; script-src 'unsafe-inline'",
    );
    expect(doc).not.toContain('\uFEFF');
  });

  it('runs only its own helper when scripts are off, under a nonce the page cannot know', () => {
    const [a, b] = [policyOf(buildPageDocument('x', { scripts: false })), policyOf(buildPageDocument('x', { scripts: false }))];
    expect(a).toMatch(/script-src 'nonce-[\w-]{20,}'$/);
    expect(a).not.toContain("script-src 'unsafe-inline'");
    expect(a).not.toBe(b);
  });

  it('keeps the page\'s own attributes, title and styles', () => {
    const doc = live('<!doctype html><html lang="fr" class="dark"><head><title>Limonade</title><style>p{}</style></head><body class="wide"><p>x</p></body></html>');
    expect(doc.documentElement.lang).toBe('fr');
    expect(doc.documentElement.className).toBe('dark');
    expect(doc.body.className).toBe('wide');
    expect(doc.title).toBe('Limonade');
    expect(doc.body.firstElementChild?.tagName).toBe('P');
  });

  it('resolves a # link inside the page, whatever base the page asks for', () => {
    expect(live('<base href="https://example.com/">', true).querySelector('base')?.getAttribute('href')).toBe('about:srcdoc');
  });
});

describe('a page whose scripts are off', () => {
  const tags = 'link, iframe, object, embed, frame';

  it('has no element that could reach out on its own', () => {
    const doc = live('<link rel=preconnect href="//a.example"><LINK/rel=preconnect href="//b.example"><meta http-equiv=refresh content="0;url=//c.example">'
      + '<iframe srcdoc="&lt;link rel=preconnect href=//d.example&gt;"></iframe><object data=x></object><embed src=x><p>kept</p>');
    expect(doc.querySelectorAll(tags)).toHaveLength(0);
    expect(doc.querySelector('meta[http-equiv=refresh]')).toBeNull();
    expect(doc.body.textContent).toContain('kept');
  });

  it('is not fooled by one hidden where a second parse would find it', () => {
    for (const html of [
      '<noscript><p title="</noscript><link rel=preconnect href=//a.example>">',
      '<template shadowrootmode=open><link rel=preconnect href=//a.example></template>',
      '<link title="><link rel=preconnect href=//a.example>">',
      '<svg><style><link rel=preconnect href=//a.example></style></svg>',
    ]) expect(buildPageDocument(html, { scripts: false }).slice(pagePrefix({ scripts: false }).length - 40)).not.toMatch(/<(link|iframe)[\s/>]/i);
  });

  it('shows its <noscript> fallback and does not disturb the layout', () => {
    const doc = live('<head><link rel=icon href=x><meta name=viewport content=x></head><body><main>x</main><noscript>Sales by day</noscript>');
    expect(doc.querySelector('body > main')).not.toBeNull();
    expect(doc.querySelector('noscript')).toBeNull();
    expect(doc.body.textContent).toContain('Sales by day');
  });

  it('is left alone when scripts are on', () => {
    expect(buildPageDocument('<link rel=icon href=x>', { scripts: true }).endsWith('<link rel=icon href=x>')).toBe(true);
  });
});

it('knows whether a page has scripts to miss', () => {
  expect(pageHasScripts('<script>draw()</script>')).toBe(true);
  expect(pageHasScripts('<button onclick="go()">')).toBe(true);
  expect(pageHasScripts('<p>The script is done</p>')).toBe(false);
});

it('the app page allows no frame to load an address', () => {
  const index = new DOMParser().parseFromString(readFileSync(join(__dirname, '../../../../index.html'), 'utf8'), 'text/html');
  expect(index.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content')).toBe("frame-src 'none'");
});

// The Swift containment test loads these in a real WKWebView; update with `vitest -u`.
it('hands the WebKit test the exact documents a frame is given', async () => {
  const nonce = 'fixture-nonce';
  const build = (html: string) => ({
    raw: html, scripts: buildPageDocument(html, { scripts: true }), static: buildPageDocument(html, { scripts: false, nonce }),
  });
  const fixture = { empty: build(''), attacks: Object.fromEntries(Object.entries(ATTACKS).map(([name, html]) => [name, build(html)])) };
  await expect(`${JSON.stringify(fixture, null, 2)}\n`).toMatchFileSnapshot('../../../../macos/Tests/OmniFexCoreTests/Fixtures/page-frames.json');
});
