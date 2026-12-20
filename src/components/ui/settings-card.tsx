import * as React from "react";
import { cn } from "@/lib/utils";
import { SURFACE_CARD, SURFACE_HEADER } from "@/lib/surfaceStyles";

export function SettingsCard({
  title,
  description,
  actions,
  className,
  bodyClassName,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const titleId = React.useId();
  return (
    <section aria-labelledby={titleId} className={cn(SURFACE_CARD, className)}>
      <div className={cn("flex flex-wrap items-baseline gap-x-2.5 gap-y-1 px-3.5 py-2", SURFACE_HEADER)}>
        <h3 id={titleId} className="text-sm font-medium text-foreground">{title}</h3>
        {description && <span className="text-xs text-muted-foreground">{description}</span>}
        {actions && <div className="ml-auto flex items-center gap-1.5">{actions}</div>}
      </div>
      <div data-settings-card-body className={cn("px-3.5 pt-1 pb-2", bodyClassName)}>{children}</div>
    </section>
  );
}

/**
 * A row of the label-column layout: muted label left, control right, help under the control.
 * Without `htmlFor` the row is a named group, so a switch or segmented control still has a name.
 */
export function SettingRow({
  label,
  htmlFor,
  help,
  sub = false,
  className,
  children,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  help?: React.ReactNode;
  sub?: boolean;
  className?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const labelId = React.useId();
  const labelClass = cn(
    "leading-snug",
    sub ? "text-xs text-foreground/75" : "text-[13px] font-medium text-foreground/90",
    help && "pt-1.5",
  );
  return (
    <div
      data-setting-row
      data-sub={sub ? "true" : undefined}
      role={htmlFor ? undefined : "group"}
      aria-labelledby={htmlFor ? undefined : labelId}
      className={cn(
        "grid gap-x-3.5 gap-y-1 py-2 border-t border-border/70 first:border-t-0",
        sub ? "grid-cols-[8.75rem_minmax(0,1fr)]" : "grid-cols-[9.75rem_minmax(0,1fr)]",
        help ? "items-start" : "items-center",
        className,
      )}
    >
      {htmlFor ? (
        <label htmlFor={htmlFor} className={labelClass}>{label}</label>
      ) : (
        <span id={labelId} className={labelClass}>{label}</span>
      )}
      <div data-setting-control className="flex min-w-0 flex-col gap-1">
        {children}
        {help && <p className="text-xs leading-relaxed text-muted-foreground">{help}</p>}
      </div>
    </div>
  );
}

export function SettingGroup({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div data-setting-group className="mb-1 ml-3 border-l border-border/70 pl-3">
      {children}
    </div>
  );
}
