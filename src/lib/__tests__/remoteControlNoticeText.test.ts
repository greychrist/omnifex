import { describe, it, expect } from 'vitest';
import { remoteControlNoticeText } from '@/lib/remoteControl';

describe('remoteControlNoticeText', () => {
  it("drops the CLI's bridge tag, with or without a part", () => {
    expect(remoteControlNoticeText('[bridge] a b')).toBe('a b');
    expect(remoteControlNoticeText('[bridge:repl] c')).toBe('c');
    expect(remoteControlNoticeText('plain')).toBe('plain');
  });
});
