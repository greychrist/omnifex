export const SURFACE_BODY_BG = 'bg-[color-mix(in_oklch,var(--color-background)_40%,var(--color-muted))]';

/** The header band, with the hairline beneath it drawn as an inset shadow. */
export const SURFACE_HEADER =
  'bg-muted shadow-[inset_0_-1px_0_0_color-mix(in_oklch,var(--color-muted-foreground)_45%,transparent)]';

export const ICON_BUTTON_CHROME =
  'p-0 rounded-sm border-0 shadow-[0_0_0_1px_color-mix(in_oklch,var(--color-muted-foreground)_30%,transparent),2px_2px_4px_rgb(0_0_0/0.08)]';

/**
 * The house card: the Lima page's and the sessions popover's. The edge is a real border (`.surface-card-edge`
 * in styles.css): WebKit drops the sides of a spread box-shadow ring.
 */
export const SURFACE_CARD = `rounded-md overflow-hidden surface-card-edge ${SURFACE_BODY_BG} shadow-[2px_2px_4px_rgb(0_0_0/0.08)]`;
