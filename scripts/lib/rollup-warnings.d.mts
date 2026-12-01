export interface RollupWarningLike {
  code?: string;
  id?: string;
  message: string;
}

export function filterDependencyAnnotations(
  warning: RollupWarningLike,
  forward: (warning: RollupWarningLike) => void,
): void;
