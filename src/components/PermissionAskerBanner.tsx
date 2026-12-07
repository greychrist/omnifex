export function PermissionAskerBanner({ asker, waiting }: { asker: string | null; waiting: number }) {
  if (!asker && waiting === 0) return null;
  return (
    <div data-testid="permission-asker" className="mx-2 -mb-1 flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
      <span className="min-w-0 truncate">
        {asker && <>Asked by <span className="font-medium text-foreground">{asker}</span></>}
      </span>
      {waiting > 0 && <span className="shrink-0 text-amber-500">{waiting} more waiting</span>}
    </div>
  );
}
