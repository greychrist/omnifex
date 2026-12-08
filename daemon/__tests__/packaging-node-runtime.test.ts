import { describe, expect, it } from 'vitest';

import { BUNDLED_NODE_VERSION, assertSameNodeAbi, expectedSha256, nodeDist, staleNodeCaches } from '../../packaging/node-runtime';

describe('bundled node runtime', () => {
  it('is a patched 26.x', () => {
    // 26.13.1 is the 2026-11-11 security release; nothing older in 26.x ships.
    const [major, minor, patch] = BUNDLED_NODE_VERSION.split('.').map(Number);
    expect(major).toBe(26);
    expect(minor * 1000 + patch).toBeGreaterThanOrEqual(13 * 1000 + 1);
  });

  it('names the official darwin-arm64 tarball and its checksum list', () => {
    expect(nodeDist('26.12.1')).toEqual({
      tarball: 'https://nodejs.org/dist/v26.12.1/node-v26.12.1-darwin-arm64.tar.gz',
      shasums: 'https://nodejs.org/dist/v26.12.1/SHASUMS256.txt',
      fileName: 'node-v26.12.1-darwin-arm64.tar.gz',
      binaryInTarball: 'node-v26.12.1-darwin-arm64/bin/node',
    });
  });

  it('finds a file\'s hash in SHASUMS256.txt, and nothing for a near miss', () => {
    const list = [
      `${'a'.repeat(64)}  node-v26.12.1-darwin-arm64.tar.gz`,
      `${'b'.repeat(64)}  node-v26.12.1-darwin-arm64.tar.xz`,
    ].join('\n');
    expect(expectedSha256(list, 'node-v26.12.1-darwin-arm64.tar.gz')).toBe('a'.repeat(64));
    expect(expectedSha256(list, 'node-v26.12.1-darwin-arm64.tar')).toBeNull();
  });

  // Native modules load in the bundled node only when both share a major.
  it('refuses to package when the build node and the bundled node differ in major', () => {
    expect(() => assertSameNodeAbi('v26.3.0', '26.12.1')).not.toThrow();
    expect(() => assertSameNodeAbi('v22.22.3', '26.12.1')).toThrow(/Node 26/);
  });
});

describe('staleNodeCaches', () => {
  // Each bump left the old ~141 MB runtime in .cache/node for good.
  it('names every cached version except the bundled one', () => {
    expect(staleNodeCaches(['26.12.1', '26.13.1', '25.0.0'], '26.13.1')).toEqual(['26.12.1', '25.0.0']);
  });

  it('names nothing when only the bundled version is cached', () => {
    expect(staleNodeCaches(['26.13.1'], '26.13.1')).toEqual([]);
  });
});
