interface Props {
  autoModeUnchecked?: boolean;
  hookAskReason?: string;
}

export function PermissionAskNotes({ autoModeUnchecked, hookAskReason }: Props) {
  return (
    <>
      {autoModeUnchecked && (
        <p className="text-xs text-amber-500">
          Auto mode&apos;s safety check did not run for this call. Allowing covers this call only.
        </p>
      )}
      {hookAskReason && <p className="text-xs text-muted-foreground">A hook asked: {hookAskReason}</p>}
    </>
  );
}
