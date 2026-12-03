import { describe, it, expect } from 'vitest';
import { lineHash, merge, type Provenance } from '../services/brain/merge';
import type { ExtractedEntity } from '../services/brain/extract';
import type { ParsedNote } from '../services/brain/types';

const entity: ExtractedEntity = {
  type: 'Subsystem',
  name: 'Permission decider',
  aliases: ['decider'],
  keywords: ['permissions', 'stdio'],
  summary: 'The stdio bridge enforcing permission changes.',
  links: [{ target: 'Projects/omnifex', relation: 'lives in' }],
  timelineEntry: 'Reworked to handle every mode, not just bypass.',
  decisions: [{ date: '2026-05-31', text: 'Enforce in OmniFex, not the CLI.' }],
  keyFacts: ['Only bypass was handled before.'],
};

const prov: Provenance = { sourceKey: 'session:abc123', date: '2026-05-31' };

describe('merge', () => {
  it('creates a note with the spec section order', () => {
    const note = merge(null, entity, prov);
    const order = [
      '## Summary',
      '## Connected to',
      '## Timeline',
      '## Decisions',
      '## Key facts',
      '## Open items',
      '## Assistant notes',
    ];
    let last = -1;
    for (const heading of order) {
      const at = note.body.indexOf(heading);
      expect(at, `${heading} present`).toBeGreaterThan(-1);
      expect(at, `${heading} in order`).toBeGreaterThan(last);
      last = at;
    }
    expect(note.body.startsWith('# Permission decider')).toBe(true);
    expect(note.frontmatter.type).toBe('Subsystem');
    expect(note.frontmatter.sources).toEqual(['session:abc123']);
  });

  it('is idempotent: merging the same extraction twice is byte-identical', () => {
    const once = merge(null, entity, prov);
    const twice = merge(once, entity, prov);
    expect(twice).toEqual(once);
    expect(JSON.stringify(twice)).toBe(JSON.stringify(once));
  });

  it('is idempotent even on a later date', () => {
    const once = merge(null, entity, prov);
    const twice = merge(once, entity, { ...prov, date: '2026-09-01' });
    expect(twice.frontmatter.updated).toBe(once.frontmatter.updated);
    expect(twice).toEqual(once);
  });

  it('never appends a Timeline entry whose source key is already recorded', () => {
    const once = merge(null, entity, prov);
    const twice = merge(once, { ...entity, timelineEntry: 'A different sentence.' }, prov);
    expect(twice.body).not.toContain('A different sentence.');
    expect(twice.body).toContain('Reworked to handle every mode');
  });

  it('appends a Timeline entry from a genuinely new source', () => {
    const first = merge(null, entity, prov);
    const second = merge(
      first,
      { ...entity, timelineEntry: 'Later work.' },
      { sourceKey: 'session:def456', date: '2026-06-02' },
    );
    expect(second.body).toContain('Later work.');
    expect(second.frontmatter.sources).toEqual(['session:abc123', 'session:def456']);
    expect(second.body.indexOf('2026-05-31')).toBeLessThan(second.body.indexOf('2026-06-02'));
  });

  it('unions aliases and keywords without duplicating or reordering', () => {
    const first = merge(null, entity, prov);
    const second = merge(
      first,
      { ...entity, aliases: ['decider', 'permission-prompt-tool'], keywords: ['stdio', 'acceptEdits'] },
      { sourceKey: 'session:def456', date: '2026-06-02' },
    );
    expect(second.frontmatter.aliases).toEqual(['decider', 'permission-prompt-tool']);
    expect(second.frontmatter.keywords).toEqual(['permissions', 'stdio', 'acceptEdits']);
  });

  it('preserves hand-written text in Open items and Assistant notes', () => {
    const first = merge(null, entity, prov);
    const edited: ParsedNote = {
      ...first,
      body: first.body.replace(
        '## Open items\n',
        '## Open items\n- check the decider on Windows\n',
      ),
    };
    const second = merge(edited, entity, { sourceKey: 'session:def456', date: '2026-06-02' });
    expect(second.body).toContain('check the decider on Windows');
  });

  it('replaces the Summary rather than accumulating summaries', () => {
    const first = merge(null, entity, prov);
    const second = merge(
      first,
      { ...entity, summary: 'A newer, better summary.' },
      { sourceKey: 'session:def456', date: '2026-06-02' },
    );
    expect(second.body).toContain('A newer, better summary.');
    expect(second.body).not.toContain('The stdio bridge enforcing permission changes.');
  });

  it('dedupes decisions, key facts and links by text', () => {
    const first = merge(null, entity, prov);
    const second = merge(first, entity, { sourceKey: 'session:def456', date: '2026-06-02' });
    expect(second.body.match(/Enforce in OmniFex/g)).toHaveLength(1);
    expect(second.body.match(/Only bypass was handled before/g)).toHaveLength(1);
    expect(second.body.match(/lives in/g)).toHaveLength(1);
  });

  it('renders links as wikilinks with their relation', () => {
    const note = merge(null, entity, prov);
    expect(note.body).toContain('- [[Projects/omnifex]] — lives in');
  });

  it('stamps the project link when given one', () => {
    const note = merge(null, entity, { ...prov, projectLink: '[[Projects/omnifex]]' });
    expect(note.frontmatter.project).toBe('[[Projects/omnifex]]');
  });

  it('takes its date from the caller and never reads a clock', () => {
    const note = merge(null, entity, { sourceKey: 's:1', date: '2020-01-01' });
    expect(note.frontmatter.created).toBe('2020-01-01');
    expect(note.frontmatter.updated).toBe('2020-01-01');
  });

  it('never changes created on a later merge', () => {
    const first = merge(null, entity, prov);
    const second = merge(
      first,
      { ...entity, summary: 'changed' },
      { sourceKey: 'session:def456', date: '2027-01-01' },
    );
    expect(second.frontmatter.created).toBe('2026-05-31');
    expect(second.frontmatter.updated).toBe('2027-01-01');
  });

  it('never lets updated precede created when sources arrive out of order', () => {
    const newer = merge(null, entity, { sourceKey: 'session:new', date: '2026-08-12' });
    const older = merge(
      newer,
      { ...entity, summary: 'from an older session' },
      { sourceKey: 'session:old', date: '2026-08-11' },
    );

    expect(older.frontmatter.created).toBe('2026-08-11');
    expect(older.frontmatter.updated).toBe('2026-08-12');
  });

  it('advances updated when a newer source arrives', () => {
    const first = merge(null, entity, { sourceKey: 'session:a', date: '2026-08-11' });
    const second = merge(
      first,
      { ...entity, summary: 'newer' },
      { sourceKey: 'session:b', date: '2026-08-12' },
    );
    expect(second.frontmatter.created).toBe('2026-08-11');
    expect(second.frontmatter.updated).toBe('2026-08-12');
  });

  it('handles an entity with nothing but a name and summary', () => {
    const bare: ExtractedEntity = {
      type: 'Topic', name: 'Something', aliases: [], keywords: [],
      summary: 'A thing.', links: [], decisions: [], keyFacts: [],
    };
    const note = merge(null, bare, prov);
    expect(note.body).toContain('## Timeline');
    expect(note.body).toContain('A thing.');
  });

  describe('re-indexing a session replaces what it contributed', () => {
    const facts = (n: ParsedNote) =>
      (n.body.split('## Key facts\n')[1] ?? '').split('\n## ')[0].split('\n').filter((l) => l.startsWith('- '));
    const decisions = (n: ParsedNote) =>
      (n.body.split('## Decisions\n')[1] ?? '').split('\n## ')[0].split('\n').filter((l) => l.startsWith('- '));

    it('drops a reworded fact from the same session instead of keeping both', () => {
      const once = merge(null, { ...entity, keyFacts: ['Only bypass was handled before.'] }, prov);
      const again = merge(once, { ...entity, keyFacts: ['Before the fix, only bypass mode was handled.'] }, prov);
      expect(facts(again)).toEqual(['- Before the fix, only bypass mode was handled.']);
    });

    it('does the same for decisions', () => {
      const once = merge(null, entity, prov);
      const again = merge(once, { ...entity, decisions: [{ date: '2026-05-31', text: 'Enforce it in OmniFex rather than the CLI.' }] }, prov);
      expect(decisions(again)).toEqual(['- **2026-05-31**: Enforce it in OmniFex rather than the CLI.']);
    });

    it('keeps facts another session contributed', () => {
      const a = merge(null, { ...entity, keyFacts: ['Fact from A.'] }, prov);
      const b = merge(a, { ...entity, keyFacts: ['Fact from B.'] }, { ...prov, sourceKey: 'session:other' });
      const a2 = merge(b, { ...entity, keyFacts: ['Fact from A, reworded.'] }, prov);
      expect(facts(a2)).toEqual(['- Fact from B.', '- Fact from A, reworded.']);
    });

    it('keeps a fact both sessions stated when one of them re-indexes without it', () => {
      const a = merge(null, { ...entity, keyFacts: ['Shared fact.'] }, prov);
      const b = merge(a, { ...entity, keyFacts: ['Shared fact.'] }, { ...prov, sourceKey: 'session:other' });
      const a2 = merge(b, { ...entity, keyFacts: [] }, prov);
      expect(facts(a2)).toEqual(['- Shared fact.']);
    });

    it('keeps a fact once hand-edited, even when its session re-indexes', () => {
      const once = merge(null, { ...entity, keyFacts: ['Machine wording.'] }, prov);
      const edited: ParsedNote = { ...once, body: once.body.replace('- Machine wording.', '- Greg rewrote this.') };
      const again = merge(edited, { ...entity, keyFacts: ['Machine wording, again.'] }, prov);
      expect(facts(again)).toEqual(['- Greg rewrote this.', '- Machine wording, again.']);
    });

    it('leaves facts with no recorded source alone (notes written before tracking)', () => {
      const legacy = merge(null, { ...entity, keyFacts: ['Old fact.'] }, prov);
      const untracked: ParsedNote = { ...legacy, frontmatter: { ...legacy.frontmatter, fact_sources: undefined } };
      const again = merge(untracked, { ...entity, keyFacts: ['New wording.'] }, prov);
      expect(facts(again)).toEqual(['- Old fact.', '- New wording.']);
      const third = merge(again, { ...entity, keyFacts: ['Newer wording.'] }, prov);
      expect(facts(third)).toEqual(['- Old fact.', '- Newer wording.']);
    });

    it('forgets hashes of lines no longer in the note', () => {
      const once = merge(null, { ...entity, keyFacts: ['Gone soon.'] }, prov);
      const deleted: ParsedNote = { ...once, body: once.body.replace('- Gone soon.\n', '') };
      const again = merge(deleted, { ...entity, keyFacts: [] }, { ...prov, sourceKey: 'session:other' });
      expect(once.frontmatter.fact_sources?.['session:abc123']).toContain(lineHash('- Gone soon.'));
      expect(again.frontmatter.fact_sources?.['session:abc123']).not.toContain(lineHash('- Gone soon.'));
    });

    it('stays idempotent', () => {
      const once = merge(null, entity, prov);
      const b = merge(once, { ...entity, keyFacts: ['From B.'] }, { ...prov, sourceKey: 'session:other' });
      expect(merge(b, { ...entity, keyFacts: ['From B.'] }, { ...prov, sourceKey: 'session:other' })).toEqual(b);
    });
  });
});
