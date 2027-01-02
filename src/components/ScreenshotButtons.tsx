import { motion } from "framer-motion";
import { createLucideIcon, SquareDashed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TooltipSimple } from "@/components/ui/tooltip-modern";
import { platform } from "@/lib/platform";

/** Lucide has no such icon: its square-dashed, minus the corner its square-pen's pen covers. */
const SquareDashedPen = createLucideIcon("square-dashed-pen", [
  ["path", { d: "M5 3a2 2 0 0 0-2 2", key: "top-left" }],
  ["path", { d: "M21 19a2 2 0 0 1-2 2", key: "bottom-right" }],
  ["path", { d: "M5 21a2 2 0 0 1-2-2", key: "bottom-left" }],
  ["path", { d: "M9 3h1", key: "top" }],
  ["path", { d: "M9 21h1", key: "bottom-1" }],
  ["path", { d: "M14 21h1", key: "bottom-2" }],
  ["path", { d: "M3 9v1", key: "left-1" }],
  ["path", { d: "M3 14v1", key: "left-2" }],
  ["path", { d: "M21 14v1", key: "right" }],
  ["path", { d: "M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z", key: "pen" }],
]);

const CAPTURES = [
  { to: "clipboard", label: "Screenshot to clipboard", keys: "⌃⇧⌘4", Icon: SquareDashed },
  { to: "file", label: "Screenshot to edit", keys: "⇧⌘4", Icon: SquareDashedPen },
] as const;

/** For remote desktops that swallow these shortcuts. */
export function ScreenshotButtons() {
  if (!platform.isDesktop) return null;
  return CAPTURES.map(({ to, label, keys, Icon }) => (
    <TooltipSimple key={to} content={`${label} (${keys})`} side="top">
      <motion.div whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }}>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          // Keeps the caret in the prompt, so ⌘V lands there afterwards.
          onMouseDown={(e) => { e.preventDefault(); }}
          onClick={() => {
            platform.captureScreenshot(to).catch((err: unknown) => {
              // The error toast shows the first 120 characters of a logged error.
              console.error(`Screenshot failed: ${err instanceof Error ? err.message : String(err)}`);
            });
          }}
          className="h-8 w-8 bg-background text-muted-foreground hover:text-foreground shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--color-muted-foreground)_30%,transparent)]"
        >
          <Icon className="h-3.5 w-3.5" />
        </Button>
      </motion.div>
    </TooltipSimple>
  ));
}
