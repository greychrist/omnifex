export const BRANCH_COLORS_PALETTE = [
  '#3b82f6',
  '#a78bfa',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#ef4444',
  '#84cc16',
];

const MAIN_FOLDER_BLUE = '#3b82f6';
const TRUNK_NAMES = new Set(['main', 'master']);

export function isTrunkBranch(name: string): boolean {
  return TRUNK_NAMES.has(name);
}

export interface ResolveInput {
  pins: Record<string, string>;
  mainFolderBranch: string | null;
  branches: string[];
}

export interface ResolveOutput {
  colors: Record<string, string>;
  trunkBlack: Set<string>;
}

function hashColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BRANCH_COLORS_PALETTE[Math.abs(hash) % BRANCH_COLORS_PALETTE.length];
}

export function resolveBranchColors(input: ResolveInput): ResolveOutput {
  const colors: Record<string, string> = {};
  const trunkBlack = new Set<string>();
  const used = new Set<string>();

  for (const branch of input.branches) {
    const pinned = input.pins[branch];
    if (pinned) {
      colors[branch] = pinned;
      used.add(pinned);
      continue;
    }
    if (isTrunkBranch(branch)) {
      trunkBlack.add(branch);
      continue;
    }
    if (input.mainFolderBranch && branch === input.mainFolderBranch) {
      colors[branch] = MAIN_FOLDER_BLUE;
      used.add(MAIN_FOLDER_BLUE);
      continue;
    }
    const next = BRANCH_COLORS_PALETTE.find((c) => !used.has(c));
    if (next) {
      colors[branch] = next;
      used.add(next);
    } else {
      colors[branch] = hashColor(branch);
    }
  }

  return { colors, trunkBlack };
}
