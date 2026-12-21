/**
 * An extractor that finds nothing must fail (ANCHOR NOT FOUND, exit 2): an empty set reads exactly like "no change".
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeProbe, catalogModelsWithoutPriceRow, handledCliRequests, loadProbeBaseline, saveProbe, spawnClaude, runProbe, type ProbeRun } from './cli-review-probe';

export interface Extractor {
  name: string;
  extract(text: string): string[];
}

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort();
}

function all(re: RegExp, text: string): string[] {
  return uniqueSorted([...text.matchAll(re)].map((m) => m[1]));
}

/** Several anchors, so the map is still found the day one of them is retired. */
const MERGE_MAP_ANCHORS = ['atis-latch', 'custom-title', 'ai-title', 'last-prompt', 'file-history-snapshot'];

/**
 * Accepted only if brace-free and holding `user:"transcript"`. The minifier leaves identifier keys
 * bare (`user:`) and quotes hyphenated ones (`"atis-latch":`): read both.
 */
export function extractMergeMap(text: string): string[] {
  for (const anchor of MERGE_MAP_ANCHORS) {
    const needle = `"${anchor}":"`;
    let at = text.indexOf(needle);
    while (at !== -1) {
      const open = text.lastIndexOf('{', at);
      const close = text.indexOf('}', at);
      if (open !== -1 && close !== -1 && at - open < 4000 && close - at < 4000) {
        const body = text.slice(open, close + 1);
        if (!body.slice(1).includes('{') && /[{,]"?user"?:"transcript"/.test(body)) {
          return uniqueSorted([...body.matchAll(/[{,]\s*(?:"([a-z][a-z0-9_-]*)"|([a-z][a-z0-9_]*)):"([a-z-]+)"/g)]
            .map((m) => `${m[1] ?? m[2]}=${m[3]}`));
        }
      }
      at = text.indexOf(needle, at + 1);
    }
  }
  return [];
}

/** The merge map does not hold every appended record type (`repl-mode` has no merge strategy). */
export function extractSessionRecordTypes(text: string): string[] {
  return all(/\{type:"([a-z][a-z0-9_-]*)",[^{}]{0,300}?\bsessionId:/g, text);
}

/** The CLI's own table of frame types it forwards to an SDK host (`!0`) or keeps back (`!1`). */
export function extractStreamFrameTypes(text: string): string[] {
  for (const m of text.matchAll(/\{assistant:!0,[^{}]{0,2000}\}/g)) {
    const body = m[0];
    if (!/[{,]result:!0/.test(body)) continue;
    return uniqueSorted([...body.matchAll(/[{,]([a-z][a-z0-9_]*):!0/g)].map((k) => k[1]));
  }
  return [];
}

/** Only what can reach `classifySystem`: zod schemas (factory name minified) and inline frames. */
export function extractSystemSubtypes(text: string): string[] {
  return uniqueSorted([
    ...text.matchAll(/type:[A-Za-z_$][\w$]*\("system"\),subtype:[A-Za-z_$][\w$]*\("([a-z_]+)"\)/g),
    ...text.matchAll(/type:"system",subtype:"([a-z_]+)"/g),
  ].map((m) => m[1]));
}

/** Every control-request zod schema (`u({subtype:T("x")`), both directions. */
export function extractControlRequestSchemas(text: string): string[] {
  return all(/[A-Za-z_$][\w$]*\(\{subtype:[A-Za-z_$][\w$]*\("([a-z_]+)"\)/g, text);
}

/** Bracket-aware: a `[^}]` capture stops at the first nested `...cond&&{…}` spread and misses keys. */
export function extractCanUseToolKeys(text: string): string[] {
  const keys: string[] = [];
  const anchor = 'subtype:"can_use_tool",';
  for (let at = text.indexOf(anchor); at !== -1; at = text.indexOf(anchor, at + 1)) {
    // Stack of open brackets; a `{` entered through a spread at the top level
    // counts as top level too.
    const stack: { close: string; keys: boolean }[] = [];
    const end = Math.min(text.length, at + 4000);
    let i = at + anchor.length;
    let expectKey = true;
    while (i < end) {
      const ch = text[i];
      const readingKeys = stack.length === 0 || stack[stack.length - 1].keys;
      if (ch === '"' || ch === "'" || ch === '`') {
        // Skip a string; template `${…}` bodies are skipped with it.
        const q = ch;
        i++;
        while (i < end && text[i] !== q) i += text[i] === '\\' ? 2 : 1;
        i++;
        expectKey = false;
        continue;
      }
      if (ch === '{' || ch === '(' || ch === '[') {
        const spread = ch === '{' && readingKeys && /\.\.\.[^,]*&&\s*$/.test(text.slice(Math.max(at, i - 120), i));
        stack.push({ close: ch === '{' ? '}' : ch === '(' ? ')' : ']', keys: spread });
        expectKey = spread;
        i++;
        continue;
      }
      if (ch === '}' || ch === ')' || ch === ']') {
        if (stack.length === 0) break;
        stack.pop();
        expectKey = false;
        i++;
        continue;
      }
      if (ch === ',') {
        expectKey = readingKeys;
        i++;
        continue;
      }
      if (expectKey && readingKeys) {
        const m = /^([a-z][a-z_]*):/.exec(text.slice(i, i + 60));
        if (m) keys.push(m[1]);
        expectKey = false;
      }
      i++;
    }
  }
  return uniqueSorted(keys);
}

export const EXTRACTORS: Extractor[] = [
  { name: 'merge-strategy map', extract: extractMergeMap },
  // Broad on purpose: attachment subtypes ride the `attachment` record and never reach the merge map.
  { name: 'type literals', extract: (t) => all(/\btype:"([a-z][a-z0-9_-]{2,40})"/g, t) },
  { name: 'subtype literals', extract: (t) => all(/\bsubtype:"([a-z][a-z0-9_]*)"/g, t) },
  { name: 'system subtypes', extract: extractSystemSubtypes },
  { name: 'stream-json frame types', extract: extractStreamFrameTypes },
  { name: 'hook_event_name', extract: (t) => all(/hook_event_name:"([A-Za-z]+)"/g, t) },
  { name: 'control envelopes', extract: (t) => all(/type:"(control_[a-z_]+)"/g, t) },
  { name: 'SDK control requests', extract: (t) => all(/this\.request\(\{subtype:"([a-z_]+)"/g, t) },
  // `SDK control requests` sees only public SDK methods; this sees every schema, @internal ones too.
  { name: 'control request schemas', extract: (t) => extractControlRequestSchemas(t) },
  { name: 'CLI flags', extract: (t) => all(/(?:\.option|Option)\("(?:-[a-zA-Z], )?(--[a-zA-Z][a-zA-Z-]*)/g, t) },
  // The CLI treats an absent origin as non-human; writeUserMessage stamps {kind:"human"}.
  { name: 'origin kinds', extract: (t) => all(/origin:\{kind:"([a-z_-]+)"/g, t) },
  { name: 'can_use_tool payload keys', extract: extractCanUseToolKeys },
  // Mostly noise; catches new fields on already-classified records, which the type sets cannot see.
  { name: 'object keys', extract: (t) => all(/[{,]([a-zA-Z_][a-zA-Z0-9_]{3,40}):/g, t) },
  // Cap generous on purpose: the init `capabilities` text runs past 2,000 characters.
  { name: '.describe() strings', extract: (t) => all(/\.describe\("((?:[^"\\]|\\.){10,8000})"\)/g, t) },
];

/** A copy, because the parser holds these inside regexes; the test holds each to `usage-runner/parser.ts`. */
export const USAGE_ANCHORS = [
  'Current session',
  'Current week',
  "What's contributing to your usage",
  "What's contributing to your limits usage",
  'Total cost:',
  'Estimated cost:',
];

export function diffSets(from: string[], to: string[]): { added: string[]; removed: string[] } {
  const a = new Set(from);
  const b = new Set(to);
  return { added: to.filter((x) => !a.has(x)), removed: from.filter((x) => !b.has(x)) };
}

export interface Inventory {
  hookEvents: readonly string[];
  catalogued: ReadonlySet<string>;
  controlSubtypesSent: string[];
  cliFlagsPassed: string[];
  isUnrecognizedRecord(type: string): boolean;
  isUnrecognizedSystemSubtype(subtype: string): boolean;
  isUnrecognizedLine(raw: Record<string, unknown>): boolean;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__tests__' || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

/** Left `unknown` on purpose: the Modern renderer draws them from there. The test holds each to modernLines.ts. */
export const RENDERED_FROM_UNKNOWN = ['summary'];

/**
 * Judged never to reach a local stream-json host as a drawn row. If one ever draws a card, classify it
 * in jsonlClassifier.ts; the test forbids a classified subtype staying here.
 */
export const UNDRAWN_SYSTEM_SUBTYPES: Readonly<Record<string, string>> = {
  task_started: 'filtered', task_updated: 'filtered', task_progress: 'filtered',
  task_notification: 'filtered', task_summary: 'filtered',
  // Dropped by isTaskLifecycleMarker's `task_` prefix; taskList.ts reads it before that filter.
  task_list_statuses: 'filtered',
  session_state_changed: 'sdk opt-in', api_retry: 'sdk opt-in', files_persisted: 'sdk opt-in',
  file_attachments_missing: 'sdk opt-in', memory_recall: 'sdk opt-in', memory_saved: 'sdk opt-in',
  plugin_install: 'sdk opt-in', local_command_output: 'sdk opt-in', post_turn_summary: 'sdk opt-in',
  control_request_progress: 'sdk opt-in', permission_retry: 'sdk opt-in',
  inherited_asks_settled: 'sdk opt-in', instruction_size_warning: 'sdk opt-in',
  agents_killed: 'sdk opt-in', thinking: 'sdk opt-in', file_snapshot: 'sdk opt-in',
  bridge_state: 'remote', bridge_status: 'remote', cloud_session_delta: 'remote',
  cloud_session_status: 'remote', code_change_published: 'remote', mirror_error: 'remote',
  peer_message_hold: 'remote', scheduled_task_fire: 'remote', tool_host_result: 'remote',
  turn_handoff_available: 'remote', turn_preempted: 'remote', upgrade_relay_marker: 'remote',
  vcs_state_changed: 'remote', worker_shutting_down: 'remote', checkpoint_done: 'remote',
  rewind_stand_in: 'remote', turn_began_before_init: 'remote', turn_starting: 'remote',
  placed: 'remote',
  // Only to a self-hosted runner's activity fd, never stdout.
  start_folder: 'remote',
  // Only to a self-hosted runner's activity fd, and only when it sets CLAUDE_RUNNER_REPORT_READY_IDLE.
  ready_idle: 'remote',
  // Stored form of a voice-call message; stdout carries the user form, and OmniFex never stamps that origin.
  voice_call_talk: 'host-only',
  // Needs the input-only `keeps_request_id`, which OmniFex never sends.
  late_allow_not_run: 'remote',
  // Only for an initialize hook matcher with `replacedByFrame`; OmniFex registers no hook callbacks.
  shell_cwd: 'host opt-in',
  // Only to a host that sets hostDrawsBashEditDiff at start, which OmniFex never does.
  subagent_file_changes: 'host opt-in',
  // Only while a ui_attach viewer holds a surface, and never to a local host on macOS; OmniFex attaches none.
  ui_audio: 'host opt-in',
};

/** Forwarded to stream-json hosts, but judged never to reach the transcript as a row. */
export const UNDRAWN_STREAM_TYPES: Readonly<Record<string, string>> = {
  // AgentSession reads it for the live reply and returns before the transcript.
  stream_event: 'consumed live',
  // Only when initialize asks for promptSuggestions, which OmniFex never does.
  prompt_suggestion: 'sdk opt-in',
  // Only when the spawn env sets CLAUDE_CODE_EMIT_TOOL_USE_SUMMARIES, which OmniFex never does.
  tool_use_summary: 'env opt-in',
  // An idle heartbeat (seen 2.1.347 while a subagent waited on a background task); stream-forward.ts drops it.
  keep_alive: 'dropped by the daemon',
};

/** Flags only the Claude CLI takes — a file holding one of these spawns `claude`. */
const CLAUDE_SPAWN_MARKERS = ["'--output-format'", "'--mcp-config'", "'--setting-sources'", "'--permission-prompt-tool'"];

export async function loadInventory(repoRoot: string): Promise<Inventory> {
  const load = (rel: string) => import(pathToFileURL(path.join(repoRoot, rel)).href);
  const { classifyJsonlLine } = await load('src/lib/jsonlClassifier.ts');
  const { classifyStandaloneKind } = await load('src/lib/messageKind.ts');
  const { HOOK_EVENTS } = await load('src/types/hooks.ts');
  const { CLI_CONTROL_REQUESTS } = await load('daemon/services/sessions/cli-control-catalog.ts');

  const sources = walk(path.join(repoRoot, 'daemon/services')).map((f) => fs.readFileSync(f, 'utf8'));
  // `mcpControl` wraps the mcp_* family; the test pins the name.
  const sent = sources.flatMap((s) =>
    [...s.matchAll(/(?:sendControlRequest|mcpControl)\s*(?:<[\s\S]{0,400}?>)?\(\s*'([a-z_]+)'/g)].map((m) => m[1]));
  const flags = sources
    .filter((s) => CLAUDE_SPAWN_MARKERS.some((m) => s.includes(m)))
    .flatMap((s) => [...s.matchAll(/'(--[a-zA-Z][a-zA-Z-]+)'/g)].map((m) => m[1]));

  return {
    hookEvents: HOOK_EVENTS,
    catalogued: new Set(Object.keys(CLI_CONTROL_REQUESTS)),
    controlSubtypesSent: uniqueSorted(sent),
    cliFlagsPassed: uniqueSorted(flags),
    // Mirrors modernLineOf: an `unknown` node with no standalone kind is the "Unrecognized record" line.
    isUnrecognizedRecord: (type) => {
      if (RENDERED_FROM_UNKNOWN.includes(type)) return false;
      const node = classifyJsonlLine({ type, timestamp: '2026-01-01T00:00:00.000Z', sessionId: 'probe' });
      return node?.kind === 'unknown' && classifyStandaloneKind(node, [node]) === null;
    },
    isUnrecognizedSystemSubtype: (subtype) =>
      classifyJsonlLine({ type: 'system', subtype, timestamp: '2026-01-01T00:00:00.000Z', session_id: 'probe', uuid: 'probe' })?.kind === 'unknown',
    isUnrecognizedLine: (raw) => {
      if (typeof raw.type === 'string' && RENDERED_FROM_UNKNOWN.includes(raw.type)) return false;
      const node = classifyJsonlLine(raw);
      return node?.kind === 'unknown' && classifyStandaloneKind(node, [node]) === null;
    },
  };
}

export interface CoverageFinding {
  check: string;
  meaning: string;
  items: string[];
}

export function coverage(text: string, inv: Inventory): CoverageFinding[] {
  const hooks = all(/hook_event_name:"([A-Za-z]+)"/g, text);
  const systemSubtypes = extractSystemSubtypes(text);
  const sdkRequests = all(/this\.request\(\{subtype:"([a-z_]+)"/g, text);
  // Offered includes @internal requests no SDK method sends.
  const offered = new Set([...sdkRequests, ...extractControlRequestSchemas(text)]);
  return [
    {
      check: 'record types OmniFex would draw as Unrecognized',
      meaning: 'BUG once the CLI writes one (check transcripts): classify it in src/lib/jsonlClassifier.ts or list it in src/lib/cliSidechannelRecords.ts',
      // Only bookkeeping types are probed: a field-less probe misreads `system` as unknown.
      items: uniqueSorted([
        ...extractMergeMap(text)
          .map((kv) => kv.split('='))
          .filter(([, strategy]) => strategy !== 'transcript')
          .map(([type]) => type),
        ...extractSessionRecordTypes(text),
      ]).filter((t) => inv.isUnrecognizedRecord(t)),
    },
    {
      check: 'stream-json frame types OmniFex would draw as Unrecognized',
      meaning: 'stdout-only, so no transcript shows them: read the emitter; if it reaches a stream-json host, give it a kind (src/lib/messageKind.ts) or consume it; if not, baseline it in UNDRAWN_STREAM_TYPES with why',
      // `system` is decided per subtype above; a field-less probe misreads it.
      items: extractStreamFrameTypes(text)
        .filter((t) => t !== 'system' && !(t in UNDRAWN_STREAM_TYPES) && inv.isUnrecognizedRecord(t)),
    },
    {
      check: 'system subtypes OmniFex would draw as Unrecognized',
      meaning: 'read the emitter: if a local stream-json host gets it, add it to SYSTEM_SUBTYPES (src/lib/jsonlClassifier.ts) with a render; if not, baseline it in UNDRAWN_SYSTEM_SUBTYPES with why',
      items: systemSubtypes.filter((s) => !(s in UNDRAWN_SYSTEM_SUBTYPES) && inv.isUnrecognizedSystemSubtype(s)),
    },
    {
      check: 'undrawn-subtype baseline entries the binary no longer has',
      meaning: 'stale: drop them from UNDRAWN_SYSTEM_SUBTYPES',
      items: Object.keys(UNDRAWN_SYSTEM_SUBTYPES).filter((s) => !systemSubtypes.includes(s)).sort(),
    },
    {
      check: 'hook events missing from HOOK_EVENTS',
      meaning: 'gap: the hooks editor cannot add these (src/types/hooks.ts)',
      items: hooks.filter((h) => !inv.hookEvents.includes(h)),
    },
    {
      check: 'HOOK_EVENTS the binary never fires',
      meaning: 'stale or renamed event in src/types/hooks.ts',
      items: inv.hookEvents.filter((h) => !hooks.includes(h)),
    },
    {
      check: 'control subtypes we send that the binary lacks',
      meaning: 'BUG if confirmed: the request will fail or hang',
      items: inv.controlSubtypesSent.filter((s) => !text.includes(`subtype:"${s}"`) && !text.includes(`case"${s}"`)),
    },
    {
      check: 'CLI flags we pass that the binary lacks',
      meaning: 'BUG if confirmed: the spawn will exit on an unknown option',
      items: inv.cliFlagsPassed.filter((f) => !text.includes(f)),
    },
    {
      check: 'SDK control requests not in the catalog',
      meaning: 'new capability: classify it wired / planned / declined in daemon/services/sessions/cli-control-catalog.ts',
      items: sdkRequests.filter((s) => !inv.catalogued.has(s)),
    },
    {
      check: 'catalog entries the SDK no longer offers',
      meaning: 'removed or renamed upstream: drop or update the entry',
      items: [...inv.catalogued].filter((s) => s !== 'initialize' && !offered.has(s)).sort(),
    },
  ];
}

/**
 * From 2.1.339 the binary is compiled ahead of time: string literals sit end to end in a pool with no
 * JS around them, so the extractors above find nothing. Only presence can be tested there.
 */
export function isCompiledBundle(text: string): boolean {
  const noJs = extractMergeMap(text).length === 0 && !/this\.request\(\{subtype:"/.test(text) && !text.includes('.describe("');
  // Positive evidence too: a file with no JS and no protocol strings is not a CLI at all.
  return noJs && text.includes('can_use_tool');
}

/** The printable runs of a compiled binary: a tenth of its size, so thousands of lookups stay cheap. */
function stringPool(text: string): string {
  return (text.match(/[\x20-\x7e]{4,}/g) ?? []).join('\n');
}

/** Extractor sets worth a presence check; object keys and describes are too many, and the SDK typings cover describes. */
const PRESENCE_CHECKED = new Set([
  'merge-strategy map', 'type literals', 'subtype literals', 'system subtypes', 'stream-json frame types',
  'hook_event_name', 'control envelopes', 'SDK control requests', 'control request schemas', 'CLI flags',
  'origin kinds', 'can_use_tool payload keys',
]);

/** The Agent SDK ships the CLI's stream-json contract as JS + typings, versioned in step (`claudeCodeVersion`). */
export interface SdkSurface {
  claudeCodeVersion: string;
  dts: string;
  requests: string[];
  hookEvents: string[];
}

export function readSdkSurface(packageRoot: string): SdkSurface {
  const pkg = path.join(packageRoot, 'package');
  const js = fs.readdirSync(pkg).filter((f) => /\.m?js$/.test(f)).map((f) => fs.readFileSync(path.join(pkg, f), 'utf8')).join('\n');
  const dts = fs.readFileSync(path.join(pkg, 'sdk.d.ts'), 'utf8');
  const hooks = /HOOK_EVENTS: readonly \[([^\]]*)\]/.exec(dts)?.[1] ?? '';
  return {
    claudeCodeVersion: JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8')).claudeCodeVersion,
    dts,
    requests: all(/this\.request\(\{subtype:"([a-z_]+)"/g, js),
    hookEvents: [...hooks.matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]),
  };
}

/** `<sdkDir>/<cliVersion>/package`, fetched with `npm pack` when absent and allowed. */
export function loadSdk(cliVersion: string, sdkDir: string, fetch: boolean): SdkSurface | string {
  const root = path.join(sdkDir, cliVersion);
  if (!fs.existsSync(path.join(root, 'package', 'sdk.d.ts'))) {
    if (!fetch) return `no SDK package at ${root}`;
    const [, , patch] = cliVersion.split('.');
    try {
      fs.mkdirSync(root, { recursive: true });
      const tgz = execFileSync('npm', ['pack', `@anthropic-ai/claude-agent-sdk@0.3.${patch}`, '--silent'], { cwd: root, encoding: 'utf8' }).trim();
      execFileSync('tar', ['xzf', tgz], { cwd: root });
    } catch (err) {
      return `npm pack of @anthropic-ai/claude-agent-sdk@0.3.${patch} failed: ${err instanceof Error ? err.message : err}`;
    }
  }
  const sdk = readSdkSurface(root);
  return sdk.claudeCodeVersion === cliVersion ? sdk : `SDK at ${root} is for ${sdk.claudeCodeVersion}, not ${cliVersion}`;
}

/** Each review fetches ~6 MB of SDK per version; only the two it compares are worth keeping. */
function pruneSdkCache(sdkDir: string, keep: string[]): void {
  let names: string[];
  try { names = fs.readdirSync(sdkDir); } catch { return; }
  for (const name of names) {
    if (/^\d+\.\d+\.\d+$/.test(name) && !keep.includes(name)) fs.rmSync(path.join(sdkDir, name), { recursive: true, force: true });
  }
}

/** Changed lines of two typings files, doc comments included: where host obligations are written down. */
export function typingsDiff(from: string, to: string): { added: string[]; removed: string[] } {
  const norm = (t: string) => t.split('\n')
    .map((l) => l.trim().replace(/^\/\*\*\s?|^\*(?!\/)\s?/, '').replace(/\s?\*\/$/, '').trim())
    .filter(Boolean);
  return diffSets(uniqueSorted(norm(from)), uniqueSorted(norm(to)));
}

export interface TranscriptScan {
  files: number;
  unrecognized: string[];
  newKeys: string[];
  newAttachmentTypes: string[];
}

function jsonlFiles(dir: string, sinceMs: number, out: string[] = []): string[] {
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) jsonlFiles(p, sinceMs, out);
    else if (e.name.endsWith('.jsonl') && fs.statSync(p).mtimeMs >= sinceMs) out.push(p);
  }
  return out;
}

/**
 * What the CLI really wrote: the only check that survives a compiled binary, and the one that catches a
 * record appended through a constant (`api-request-route`, 2.1.337), which no literal extractor sees.
 */
export function scanTranscripts(configDirs: string[], to: string, inv: Inventory, sinceMs = 0): TranscriptScan {
  const keys = { known: new Set<string>(), seen: new Set<string>() };
  const attachments = { known: new Set<string>(), seen: new Set<string>() };
  const unrecognized = new Set<string>();
  let files = 0;
  for (const dir of configDirs) {
    for (const file of jsonlFiles(path.join(dir, 'projects'), sinceMs)) {
      const rows: Record<string, unknown>[] = [];
      for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        try { rows.push(JSON.parse(line)); } catch { /* a partly written last line */ }
      }
      const written = rows.some((r) => r.version === to);
      if (written) files++;
      for (const r of rows) {
        if (typeof r.version === 'string') collect(r, r.version === to ? 'seen' : 'known');
        if (!written || (r.version !== undefined && r.version !== to)) continue;
        if (inv.isUnrecognizedLine(r)) unrecognized.add(String(r.type) + (r.subtype ? `/${r.subtype}` : ''));
      }
    }
  }
  function collect(r: Record<string, unknown>, v: 'known' | 'seen') {
    for (const k of Object.keys(r)) keys[v].add(`${r.type}.${k}`);
    const a = r.attachment as { type?: unknown } | undefined;
    if (r.type === 'attachment' && typeof a?.type === 'string') attachments[v].add(a.type);
  }
  return {
    files,
    unrecognized: uniqueSorted(unrecognized),
    newKeys: uniqueSorted([...keys.seen].filter((k) => !keys.known.has(k))),
    newAttachmentTypes: uniqueSorted([...attachments.seen].filter((t) => !attachments.known.has(t))),
  };
}

/** Coverage against a compiled binary: presence in its string pool, discovery from the SDK. */
export function compiledCoverage(pool: string, inv: Inventory, sdk: SdkSurface): CoverageFinding[] {
  const offered = new Set(sdk.requests);
  return [
    {
      check: 'hook events missing from HOOK_EVENTS',
      meaning: 'gap: the hooks editor cannot add these (src/types/hooks.ts); read from the SDK typings',
      items: sdk.hookEvents.filter((h) => !inv.hookEvents.includes(h)),
    },
    {
      check: 'HOOK_EVENTS the binary never fires',
      meaning: 'stale or renamed event in src/types/hooks.ts',
      items: inv.hookEvents.filter((h) => !sdk.hookEvents.includes(h) && !pool.includes(h)),
    },
    {
      check: 'control subtypes we send that the binary lacks',
      meaning: 'BUG if confirmed: the request will fail or hang',
      items: inv.controlSubtypesSent.filter((s) => !pool.includes(s)),
    },
    {
      check: 'CLI flags we pass that the binary lacks',
      meaning: 'BUG if confirmed: the spawn will exit on an unknown option',
      items: inv.cliFlagsPassed.filter((f) => !pool.includes(f)),
    },
    {
      check: 'undrawn-subtype baseline entries the binary no longer has',
      meaning: 'stale: drop them from UNDRAWN_SYSTEM_SUBTYPES',
      items: Object.keys(UNDRAWN_SYSTEM_SUBTYPES).filter((s) => !pool.includes(s)).sort(),
    },
    {
      check: 'SDK control requests not in the catalog',
      meaning: 'new capability: classify it wired / planned / declined in daemon/services/sessions/cli-control-catalog.ts',
      items: sdk.requests.filter((s) => !inv.catalogued.has(s)),
    },
    {
      check: 'catalog entries the SDK no longer offers',
      meaning: 'removed or renamed upstream: drop or update the entry',
      items: [...inv.catalogued].filter((s) => s !== 'initialize' && !offered.has(s) && !pool.includes(s)).sort(),
    },
  ];
}

function resolveBundle(versionOrPath: string, versionsDir: string): string {
  return versionOrPath.includes('/') ? versionOrPath : path.join(versionsDir, versionOrPath);
}

function readBundle(p: string): string {
  // latin1 maps every byte to one char: the bundle is JS with binary around it.
  return fs.readFileSync(p, 'latin1');
}

const LIST_CAP = 40;

function listLines(prefix: string, items: string[], full: boolean): string[] {
  const cap = full ? Infinity : LIST_CAP;
  const shown = items.slice(0, cap).map((i) => `    ${prefix} ${!full && i.length > 240 ? `${i.slice(0, 240)}…` : i}`);
  if (items.length > cap) shown.push(`    … ${items.length - LIST_CAP} more (--full lists all)`);
  return shown;
}

export interface ReviewArgs {
  from: string;
  to: string;
  versionsDir: string;
  repoRoot: string;
  full?: boolean;
  /** Holds `<cliVersion>/package/` of @anthropic-ai/claude-agent-sdk. */
  sdkDir?: string;
  fetchSdk?: boolean;
  /** Each account's config dir; its `projects/` is scanned for what the CLI really wrote. */
  configDirs?: string[];
  /** Runs a real session on the installed binary; costs money, so only `--probe` passes it. */
  probe?: (binaryPath: string) => Promise<ProbeRun>;
  /** Holds `<version>.json` from each probe, so the next review can diff stdout frames version to version. */
  probeDir?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export async function runReview({
  from, to, versionsDir, repoRoot, full = false,
  sdkDir = path.join(os.tmpdir(), 'cli-review-sdk'), fetchSdk = true, configDirs = [], probe, probeDir,
}: ReviewArgs): Promise<{
  report: string;
  anchorsMissing: string[];
}> {
  const fromPath = resolveBundle(from, versionsDir);
  const toPath = resolveBundle(to, versionsDir);
  if (!fs.existsSync(toPath)) {
    throw new Error(`${to} is not installed (looked for ${toPath}); nothing to review against`);
  }
  const out: string[] = [`# Claude Code bundle review: ${from} -> ${to}`, ''];
  const anchorsMissing = new Set<string>();
  const toText = readBundle(toPath);
  const compiled = isCompiledBundle(toText);
  const fromText = fs.existsSync(fromPath) ? readBundle(fromPath) : null;
  const inv = await loadInventory(repoRoot);

  out.push(`## Version to version`);
  if (fromText === null) {
    out.push(`${from} is not installed (looked for ${fromPath}) — version diff skipped; coverage below still applies.`);
  } else if (compiled) {
    out.push(`${to} is compiled ahead of time: its literals sit in a string pool with no JS to parse, so nothing new can be listed.`,
      `Below: what ${from} had that ${to}'s pool no longer holds (a substring test, so a removal can hide inside a longer string).`);
    const pool = stringPool(toText);
    const fromCompiled = isCompiledBundle(fromText);
    for (const e of EXTRACTORS.filter((x) => PRESENCE_CHECKED.has(x.name))) {
      const a = fromCompiled ? [] : e.extract(fromText).map((v) => v.split('=')[0]);
      if (a.length === 0) {
        out.push(`- ${e.name}: not extractable from ${from}`);
        continue;
      }
      const gone = a.filter((v) => !pool.includes(v));
      out.push(gone.length === 0 ? `- ${e.name}: all ${a.length} still present` : `- ${e.name}: ${gone.length} of ${a.length} no longer in ${to}`);
      out.push(...listLines('-', gone, full));
    }
  } else {
    const toSets = new Map(EXTRACTORS.map((e) => [e.name, e.extract(toText)]));
    for (const [name, set] of toSets) if (set.length === 0) anchorsMissing.add(name);
    for (const e of EXTRACTORS) {
      const a = e.extract(fromText);
      const b = toSets.get(e.name) ?? [];
      if (a.length === 0) anchorsMissing.add(e.name);
      if (a.length === 0 || b.length === 0) {
        out.push(`- ${e.name}: ANCHOR NOT FOUND (${from}: ${a.length}, ${to}: ${b.length})`);
        continue;
      }
      const { added, removed } = diffSets(a, b);
      if (added.length === 0 && removed.length === 0) {
        out.push(`- ${e.name}: same (${b.length})`);
      } else {
        out.push(`- ${e.name}: +${added.length} -${removed.length} (${a.length} -> ${b.length})`);
        out.push(...listLines('+', added, full), ...listLines('-', removed, full));
      }
    }
  }

  if (fromText !== null && !compiled) {
    out.push('', `## /usage anchors (occurrences ${from} -> ${to}; 0 means the scraper is blind)`);
    for (const a of USAGE_ANCHORS) {
      const before = fromText.split(a).length - 1;
      const after = toText.split(a).length - 1;
      // Any drop is worth a look: the binary embeds its own changelog, which
      // keeps quoting a reworded string after the UI stops rendering it.
      const dropped = after < before ? ' — DROPPED: check the string still renders, not just the changelog' : '';
      out.push(`- ${a}: ${before} -> ${after}${dropped}`);
    }
  } else {
    // A compiled pool stores each literal once, so counts across versions mean nothing.
    out.push('', `## /usage anchors in ${to} (0 means the scraper is blind${compiled ? '; the pool stores each string once' : ''})`);
    for (const a of USAGE_ANCHORS) out.push(`- ${a}: ${toText.split(a).length - 1}`);
  }

  let toSdk: SdkSurface | null = null;
  if (compiled) {
    out.push('', `## Agent SDK typings ${from} -> ${to} (the stream-json contract and its doc comments)`);
    const fromSdk = loadSdk(from, sdkDir, fetchSdk);
    const sdk = loadSdk(to, sdkDir, fetchSdk);
    pruneSdkCache(sdkDir, [from, to]);
    if (typeof sdk === 'string') {
      anchorsMissing.add('SDK typings');
      out.push(`- ${sdk}`);
    } else {
      toSdk = sdk;
      if (typeof fromSdk === 'string') {
        out.push(`- ${fromSdk}: typings diff skipped`);
      } else {
        const reqs = diffSets(fromSdk.requests, sdk.requests);
        out.push(`- SDK control requests: +${reqs.added.length} -${reqs.removed.length} (${sdk.requests.length})`);
        out.push(...listLines('+', reqs.added, full), ...listLines('-', reqs.removed, full));
        const lines = typingsDiff(fromSdk.dts, sdk.dts);
        out.push(`- sdk.d.ts lines: +${lines.added.length} -${lines.removed.length}`);
        out.push(...listLines('+', lines.added, full), ...listLines('-', lines.removed, full));
      }
    }
  }

  const since = (fs.existsSync(fromPath) ? fs.statSync(fromPath) : fs.statSync(toPath)).mtimeMs - DAY_MS;
  const scan = scanTranscripts(configDirs, to, inv, since);
  out.push('', `## Transcripts written by ${to} (${scan.files} files across ${configDirs.length} config dirs)`);
  if (configDirs.length > 0 && scan.files === 0) out.push(`- none yet: run a session on ${to} and rerun before calling this clean`);
  out.push(`- records OmniFex draws as Unrecognized: ${scan.unrecognized.length === 0 ? 'none' : `${scan.unrecognized.length} — BUG: classify in src/lib/jsonlClassifier.ts or list in src/lib/cliSidechannelRecords.ts`}`);
  out.push(...listLines('*', scan.unrecognized, full));
  out.push(`- top-level keys no earlier version wrote: ${scan.newKeys.length}`);
  out.push(...listLines('+', scan.newKeys, full));
  out.push(`- attachment types no earlier version wrote: ${scan.newAttachmentTypes.length}`);
  out.push(...listLines('+', scan.newAttachmentTypes, full));

  out.push('', `## Stdout probe of ${to} (stream-json frames no transcript holds)`);
  if (!probe) {
    out.push(`- skipped: rerun with --probe (a short real session, under $1) before calling stdout-only frames clean`);
  } else {
    const run = await probe(toPath);
    const before = probeDir ? loadProbeBaseline(probeDir, to) : null;
    const a = analyzeProbe(run.frames, inv, handledCliRequests(repoRoot), before);
    if (run.error) out.push(`- probe stopped early: ${run.error}${run.stderr ? ` (stderr: ${run.stderr.trim().slice(0, 300)})` : ''}`);
    if (run.frames.length === 0) {
      anchorsMissing.add('stdout probe');
    } else if (probeDir) {
      saveProbe(probeDir, to, a, run.frames);
      out.push(`- raw frames: ${path.join(probeDir, `${to}.frames.jsonl`)}`);
    }
    out.push(`- ${run.frames.length} frames, ${a.kinds.length} kinds, $${a.costUsd.toFixed(4)}`);
    out.push(...listLines('·', a.kinds, full));
    out.push(`- frames OmniFex would draw as Unrecognized: ${a.unrecognized.length === 0 ? 'none' : `${a.unrecognized.length} — read the emitter; give it a kind (src/lib/messageKind.ts), consume it, or baseline it in UNDRAWN_STREAM_TYPES / UNDRAWN_SYSTEM_SUBTYPES with why`}`);
    out.push(...listLines('*', a.unrecognized, full));
    out.push(`- CLI -> host requests the engine fails as unhandled: ${a.unhandledCliRequests.length === 0 ? 'none' : `${a.unhandledCliRequests.length} — a capability the CLI may expect a host to serve`}`);
    out.push(...listLines('*', a.unhandledCliRequests, full));
    out.push(`- task_progress frames with a summary: ${a.taskProgress.withSummary} of ${a.taskProgress.frames}${a.taskProgress.frames === 0 ? ' (no subagent progress seen: agentProgressSummaries unverified)' : ''}`);
    const unpriced = catalogModelsWithoutPriceRow(run.frames);
    if (!unpriced && run.frames.length > 0) anchorsMissing.add('model catalog');
    out.push(`- catalog models with no price row of their own: ${!unpriced ? 'unknown (no model catalog in the initialize reply)' : unpriced.length === 0 ? 'none' : `${unpriced.length} — add one to SHIPPED_PRICING (src/lib/pricing.ts), or its spend and name are wrong`}`);
    out.push(...listLines('*', unpriced ?? [], full));
    if (!before) {
      out.push(`- no probe earlier than ${to} saved${probeDir ? ` in ${probeDir}` : ''}: the frame diff starts next review`);
    } else {
      out.push(`- kinds no earlier probe printed: ${a.newKinds.length}`, ...listLines('+', a.newKinds, full));
      out.push(`- kinds an earlier probe printed and ${to} did not: ${a.goneKinds.length} (same prompts, but the model's choices vary)`, ...listLines('-', a.goneKinds, full));
      out.push(`- keys new on kinds both printed: ${a.newKeys.length}`, ...listLines('+', a.newKeys, full));
    }
  }

  out.push('', `## Installed ${to} vs OmniFex`);
  const findings = compiled
    ? (toSdk ? compiledCoverage(stringPool(toText), inv, toSdk) : [])
    : coverage(toText, inv);
  for (const f of findings) {
    out.push(`- ${f.check}: ${f.items.length === 0 ? 'none' : `${f.items.length} — ${f.meaning}`}`);
    out.push(...listLines('*', f.items, full));
  }
  if (compiled) out.push(`- record, frame and system-subtype coverage: from the transcripts and the stdout probe above; the pool cannot list them`);
  if (anchorsMissing.size > 0) {
    out.push('', `ANCHOR NOT FOUND: ${[...anchorsMissing].join(', ')}. The CLI or this script moved — fix scripts/cli-review-diff.ts; an empty set is not a clean result.`);
  }
  return { report: out.join('\n'), anchorsMissing: [...anchorsMissing] };
}

/** Account config dirs from OmniFex's own database; `CLI_REVIEW_CONFIG_DIRS` (colon-separated) overrides. */
function accountConfigDirs(): string[] {
  if (process.env.CLI_REVIEW_CONFIG_DIRS) return process.env.CLI_REVIEW_CONFIG_DIRS.split(':').filter(Boolean);
  const dbPath = path.join(userDataDir(), 'greychrist.db');
  if (!fs.existsSync(dbPath)) return [];
  const rows = execFileSync('sqlite3', ['-readonly', dbPath, "SELECT config_dir FROM accounts WHERE engine = 'claude'"], { encoding: 'utf8' });
  return rows.split('\n').filter(Boolean);
}

function userDataDir(): string {
  return process.env.OMNIFEX_USER_DATA_DIR ?? path.join(os.homedir(), 'Library/Application Support/OmniFex');
}

async function main(argv: string[]): Promise<number> {
  const full = argv.includes('--full');
  const withProbe = argv.includes('--probe');
  const [from, to] = argv.filter((a) => !a.startsWith('--'));
  if (!from || !to) {
    console.error('usage: npm run cli-review:diff -- <reviewedVersion> <installedVersion> [--full] [--probe]');
    return 1;
  }
  // The reviewing session's own account pays for the probe unless CLI_REVIEW_PROBE_CONFIG_DIR names another.
  const probeConfigDir = process.env.CLI_REVIEW_PROBE_CONFIG_DIR ?? process.env.CLAUDE_CONFIG_DIR;
  const probeModel = process.env.CLI_REVIEW_PROBE_MODEL ?? 'haiku';
  const versionsDir = process.env.CLAUDE_VERSIONS_DIR ?? path.join(os.homedir(), '.local/share/claude/versions');
  try {
    const { report, anchorsMissing } = await runReview({
      from, to, versionsDir, full, repoRoot: path.resolve(import.meta.dirname, '..'), configDirs: accountConfigDirs(),
      probeDir: path.join(userDataDir(), 'cli-review-probes'),
      ...(withProbe ? { probe: (bin: string) => runProbe({ spawn: spawnClaude(bin, probeModel, probeConfigDir), timeoutMs: 240_000 }) } : {}),
    });
    console.log(report);
    return anchorsMissing.length > 0 ? 2 : 0;
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
