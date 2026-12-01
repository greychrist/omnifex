// Rollup reads any comment mentioning `@__PURE__` as an annotation; zod's prose comments trip it, and only the comment is dropped.
export function filterDependencyAnnotations(warning, forward) {
  if (warning.code === 'INVALID_ANNOTATION' && warning.id?.includes('/node_modules/')) return;
  forward(warning);
}
