export const SURFACE_BODY_BG = 'bg-[color-mix(in_oklch,var(--color-background)_40%,var(--color-muted))]';

/** The header band, with the hairline beneath it drawn as an inset shadow. */
export const SURFACE_HEADER =
  'bg-muted shadow-[inset_0_-1px_0_0_color-mix(in_oklch,var(--color-muted-foreground)_45%,transparent)]';

/** A 1px ring in the hairline color, as a shadow so it takes no layout. */
export const SURFACE_RING = 'shadow-[0_0_0_1px_color-mix(in_oklch,var(--color-muted-foreground)_45%,transparent),2px_2px_4px_rgb(0_0_0/0.08)]';

export const ICON_BUTTON_CHROME =
  'p-0 rounded-sm border-0 shadow-[0_0_0_1px_color-mix(in_oklch,var(--color-muted-foreground)_30%,transparent),2px_2px_4px_rgb(0_0_0/0.08)]';

/** The house card: the Lima page's and the sessions popover's. */
export const SURFACE_CARD = `rounded-md border-0 overflow-hidden ${SURFACE_BODY_BG} ${SURFACE_RING}`;
