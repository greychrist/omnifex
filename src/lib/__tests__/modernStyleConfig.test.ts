import { describe, it, expect } from 'vitest';
import {
  createDefaultConfig,
  mergeConfig,
  modernCssVars,
  DEFAULT_MODERN,
  MODERN_ANSWER_SIZES,
} from '@/lib/messageRenderingConfig';

describe('Modern style config', () => {
  it('defaults to how Modern looked before it had settings', () => {
    const m = createDefaultConfig().modern;
    expect(m.timelineOpen).toBe('while-running');
    expect(m.showThoughts).toBe(true);
    expect(m.font).toBe('geist');
    expect(m.answerSize).toBe(14);
    expect(m.promptTint).toBeNull();
    expect(m.failedColor).toBeNull();
    expect(m.answerCardColor).toBeNull();
    expect(m.remoteNote).toBe('Originated on Remote Session');
    expect(m.promptSaturation).toBe(50);
    expect(m.answerCardSaturation).toBe(50);
    expect(m.promptBrightness).toBe(100);
    expect(m.answerCardBrightness).toBe(100);
    expect(m).not.toHaveProperty('failedSaturation');
    expect(m.promptShadow).toBe(true);
    expect(m.answerCardShadow).toBe(true);
    expect(m.promptColorEnabled).toBe(true);
    expect(m.answerCardColorEnabled).toBe(true);
    expect(m.stepIcons.thought).toBe('Brain');
    expect(m.stepIcons.command).toBe('Terminal');
    expect(m.stepIcons.tool).toBe('Wrench');
    expect(m.stepIcons.design).toBe('Palette');
    expect(Object.values(m.stepColors).every((c) => c === null)).toBe(true);
    expect(Object.keys(m.stepColors).sort()).toEqual([...Object.keys(m.stepIcons)].sort());
  });

  it('keeps a saved step color that is a hex and drops anything else', () => {
    const cfg = mergeConfig({ version: 5, modern: { stepColors: { read: '#22c55e', edit: 'teal', bogus: '#000000' } } });
    expect(cfg.modern.stepColors.read).toBe('#22c55e');
    expect(cfg.modern.stepColors.edit).toBeNull();
    expect(cfg.modern.stepColors).not.toHaveProperty('bogus');
  });

  it('returns independent step color maps', () => {
    const a = createDefaultConfig();
    a.modern.stepColors.read = '#22c55e';
    expect(createDefaultConfig().modern.stepColors.read).toBeNull();
  });

  it('returns independent copies', () => {
    const a = createDefaultConfig();
    a.modern.stepIcons.read = 'Bot';
    expect(createDefaultConfig().modern.stepIcons.read).toBe(DEFAULT_MODERN.stepIcons.read);
  });

  it('merges valid saved fields and drops junk', () => {
    const cfg = mergeConfig({
      version: 5,
      modern: {
        timelineOpen: 'always',
        showThoughts: false,
        font: 'content',
        answerSize: 16,
        promptTint: '#22c55e',
        failedColor: 'red',
        answerCardColor: '#0ea5e9',
        stepIcons: { read: 'Bot', edit: 'NotAnIcon', bogus: 'Bot' },
      },
    });
    expect(cfg.modern.timelineOpen).toBe('always');
    expect(cfg.modern.showThoughts).toBe(false);
    expect(cfg.modern.font).toBe('content');
    expect(cfg.modern.answerSize).toBe(16);
    expect(cfg.modern.promptTint).toBe('#22c55e');
    expect(cfg.modern.failedColor).toBeNull();
    expect(cfg.modern.answerCardColor).toBe('#0ea5e9');
    expect(mergeConfig({ version: 5, modern: { answerCardColor: 'teal' } }).modern.answerCardColor).toBeNull();
    expect(cfg.modern.stepIcons.read).toBe('Bot');
    expect(cfg.modern.stepIcons.edit).toBe(DEFAULT_MODERN.stepIcons.edit);
    expect(cfg.modern.stepIcons).not.toHaveProperty('bogus');
  });

  it('keeps a remote note as typed, trimmed, and falls back to the built-in one when blank', () => {
    expect(mergeConfig({ version: 5, modern: { remoteNote: '  From my phone ' } }).modern.remoteNote).toBe('From my phone');
    expect(mergeConfig({ version: 5, modern: { remoteNote: '   ' } }).modern.remoteNote).toBe('Originated on Remote Session');
    expect(mergeConfig({ version: 5, modern: { remoteNote: 7 } }).modern.remoteNote).toBe('Originated on Remote Session');
  });

  it('keeps a saturation or brightness from 0 to 100 percent, caps a larger one and drops anything else', () => {
    const ok = mergeConfig({ version: 5, modern: { promptSaturation: 0, answerCardSaturation: 65, promptBrightness: 100, answerCardBrightness: 40 } }).modern;
    expect([ok.promptSaturation, ok.answerCardSaturation, ok.promptBrightness, ok.answerCardBrightness]).toEqual([0, 65, 100, 40]);
    // Saved when the scale ran to 200%.
    const over = mergeConfig({ version: 5, modern: { promptSaturation: 150, promptBrightness: 200 } }).modern;
    expect([over.promptSaturation, over.promptBrightness]).toEqual([100, 100]);
    const bad = mergeConfig({ version: 5, modern: { promptSaturation: -5, answerCardSaturation: '50', promptBrightness: Number.NaN, answerCardBrightness: null, failedSaturation: 50 } }).modern;
    expect([bad.promptSaturation, bad.answerCardSaturation, bad.promptBrightness, bad.answerCardBrightness]).toEqual([50, 50, 100, 100]);
    expect(bad).not.toHaveProperty('failedSaturation');
  });

  it('keeps a saved drop shadow choice and drops anything that is not a boolean', () => {
    const ok = mergeConfig({ version: 5, modern: { promptShadow: false, answerCardShadow: false } }).modern;
    expect([ok.promptShadow, ok.answerCardShadow]).toEqual([false, false]);
    const bad = mergeConfig({ version: 5, modern: { promptShadow: 'no', answerCardShadow: 0 } }).modern;
    expect([bad.promptShadow, bad.answerCardShadow]).toEqual([true, true]);
  });

  it('keeps a saved color on/off choice and drops anything that is not a boolean', () => {
    const ok = mergeConfig({ version: 5, modern: { promptColorEnabled: false, answerCardColorEnabled: false } }).modern;
    expect([ok.promptColorEnabled, ok.answerCardColorEnabled]).toEqual([false, false]);
    const bad = mergeConfig({ version: 5, modern: { promptColorEnabled: 'off', answerCardColorEnabled: null } }).modern;
    expect([bad.promptColorEnabled, bad.answerCardColorEnabled]).toEqual([true, true]);
  });

  it('rejects an answer size off the list', () => {
    expect(mergeConfig({ version: 5, modern: { answerSize: 99 } }).modern.answerSize).toBe(14);
    expect(MODERN_ANSWER_SIZES).toContain(14);
  });

  it('keeps an older saved config intact, adding Modern defaults', () => {
    const cfg = mergeConfig({ version: 5, cardBorderRadius: 4 });
    expect(cfg.cardBorderRadius).toBe(4);
    expect(cfg.modern).toEqual(DEFAULT_MODERN);
  });

  describe('modernCssVars', () => {
    it('uses Geist and 14/20 by default, leaving the tints to the stylesheet', () => {
      const v = modernCssVars(DEFAULT_MODERN);
      expect(v['--modern-font']).toMatch(/^'Geist'/);
      expect(v['--modern-answer-size']).toBe('14px');
      expect(v['--modern-answer-leading']).toBe('20px');
      expect(v['--modern-prompt-tint']).toBeNull();
      expect(v['--modern-final-tint']).toBeNull();
      expect(v['--modern-final-saturation']).toBe('0.5');
      expect(v['--modern-prompt-saturation']).toBe('0.5');
      expect(v['--modern-final-brightness']).toBeNull();
      expect(v['--modern-prompt-brightness']).toBeNull();
    });

    it('hands each card its chosen color as it is', () => {
      const v = modernCssVars({ ...DEFAULT_MODERN, promptTint: '#0000ff', answerCardColor: '#ffffff' });
      expect(v['--modern-prompt-tint']).toBe('#0000ff');
      expect(v['--modern-final-tint']).toBe('#ffffff');
      expect(v).not.toHaveProperty('--modern-prompt-hue');
      expect(v).not.toHaveProperty('--modern-final-hue');
    });

    it('turns each card brightness into a multiplier of its color\'s lightness', () => {
      const v = modernCssVars({ ...DEFAULT_MODERN, promptBrightness: 50, answerCardBrightness: 100 });
      expect(v['--modern-prompt-brightness']).toBe('0.5');
      expect(v['--modern-final-brightness']).toBeNull();
    });

    it('turns each card saturation into a multiplier of its color\'s strength, grey picks included', () => {
      const v = modernCssVars({ ...DEFAULT_MODERN, promptSaturation: 25, answerCardSaturation: 100 });
      expect(v['--modern-prompt-saturation']).toBe('0.25');
      expect(v['--modern-final-saturation']).toBeNull();
    });

    it('follows the Typography content font and a chosen tint', () => {
      const v = modernCssVars({ ...DEFAULT_MODERN, font: 'content', answerSize: 16, promptTint: '#22c55e' });
      expect(v['--modern-font']).toBe('var(--chat-content-font)');
      expect(v['--modern-answer-size']).toBe('16px');
      expect(v['--modern-answer-leading']).toBe('23px');
      expect(v['--modern-prompt-tint']).toBe('#22c55e');
    });
  });
});

describe('Modern answer style', () => {
  it('is the card by default; a saved line is kept and junk is dropped', () => {
    expect(createDefaultConfig().modern.answerStyle).toBe('card');
    expect(mergeConfig({ version: 5, modern: { answerStyle: 'line' } }).modern.answerStyle).toBe('line');
    expect(mergeConfig({ version: 5, modern: { answerStyle: 'banner' } }).modern.answerStyle).toBe('card');
  });
});

describe('Modern card stylesheet', () => {
  const css = async () => (await import('node:fs')).readFileSync(new URL('../../styles.css', import.meta.url), 'utf8');

  it('fills each card with exactly its color, the built-in one by default', async () => {
    const text = await css();
    const prompt = /\.modern-format \.modern-prompt \{([^}]*)\}/.exec(text)?.[1] ?? '';
    const final = /\.modern-format \.modern-final-card \{([^}]*)\}/.exec(text)?.[1] ?? '';
    expect(prompt).toMatch(/--modern-card-fill:\s*var\(--modern-prompt-tint, oklch\(0\.45 0\.15 255\)\)/);
    expect(final).toMatch(/--modern-card-fill:\s*var\(--modern-final-tint, oklch\(50\.8% 0\.118 165\.612\)\)/);
    const shared = /\.modern-format :is\(\.modern-prompt, \.modern-final-card\) \{([^}]*)\}/.exec(text)?.[1] ?? '';
    // 100% saturation and brightness multiply by 1: the color itself.
    expect(shared).toMatch(/--modern-card-bg:\s*oklch\(from var\(--modern-card-fill\) calc\(l \* var\(--modern-card-brightness\)\) calc\(c \* var\(--modern-card-saturation\)\) h\)/);
    expect(shared).toMatch(/background-color:\s*var\(--modern-card-bg\)/);
    // The edge comes from the chosen color, so Saturation and Brightness leave it alone.
    expect(shared).toMatch(/--modern-card-border:\s*oklch\(from var\(--modern-card-fill\) calc\(l \+ 0\.1\) c h\)/);
    expect(shared).toMatch(/border:\s*1px solid var\(--modern-card-border\)/);
    expect(text).not.toMatch(/--modern-card-lift/);
  });

  it('sets black or white text on the card, whichever reads', async () => {
    const shared = /\.modern-format :is\(\.modern-prompt, \.modern-final-card\) \{([^}]*)\}/.exec(await css())?.[1] ?? '';
    expect(shared).toMatch(/color:\s*oklch\(from var\(--modern-card-bg\) calc\(\(0\.62 - l\) \* 1000\) 0 0\)/);
  });

  it("draws the person badge inside out: the chat's background and text, ringed in the card's color", async () => {
    const text = await css();
    const rule = /\.modern-format \.modern-prompt-badge \{([^}]*)\}/.exec(text)?.[1] ?? '';
    expect(rule).toMatch(/background-color:\s*var\(--color-background\)/);
    expect(rule).toMatch(/border:\s*1px solid var\(--modern-card-border\)/);
    expect(rule).toMatch(/[^-]color:\s*var\(--color-foreground\)/);
    // A card without color has no fill to ring it with: the badge takes the theme's border.
    const plain = /\.modern-format \.modern-card-plain > \.modern-prompt-badge \{([^}]*)\}/.exec(text)?.[1] ?? '';
    expect(plain).toMatch(/border-color:\s*var\(--color-border\)/);
  });

});

describe('Modern answer line stylesheet', () => {
  it('draws a 2px bar in the chip green by default', async () => {
    const fs = await import('node:fs');
    const css = fs.readFileSync(new URL('../../styles.css', import.meta.url), 'utf8');
    const rule = /\.modern-format \.modern-final-line \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/border-left:\s*2px solid var\(--modern-final-tint, oklch\(50\.8% 0\.118 165\.612\)\)/);
    expect(css).toMatch(/--modern-card-glow: var\(--modern-final-tint, oklch\(50\.8% 0\.118 165\.612\)\)/);
  });
});



describe('Modern user prompt style', () => {
  it('is the card by default; a saved line is kept and junk is dropped', () => {
    expect(createDefaultConfig().modern.promptStyle).toBe('card');
    expect(mergeConfig({ version: 6, modern: { promptStyle: 'line' } }).modern.promptStyle).toBe('line');
    expect(mergeConfig({ version: 6, modern: { promptStyle: 'banner' } }).modern.promptStyle).toBe('card');
  });

  it('draws the line as a 2px bar on the left in the prompt blue by default', async () => {
    const fs = await import('node:fs');
    const css = fs.readFileSync(new URL('../../styles.css', import.meta.url), 'utf8');
    const rule = /\.modern-format \.modern-prompt-line \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/border-left:\s*2px solid var\(--modern-prompt-tint, oklch\(0\.45 0\.15 255\)\)/);
  });
});
