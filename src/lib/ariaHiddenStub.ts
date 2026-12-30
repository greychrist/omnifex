/**
 * Replaces the `aria-hidden` package Radix uses to hide the app behind a dialog, menu or select. Once an app such as a
 * dictation tool has read the page, WebKit answers each `aria-hidden` removal by recomputing style for every element
 * of every hidden tab: closing a dialog took 1 s in use and 6 s with eight long sessions. Headless runs never show it,
 * because accessibility is off there. Dialogs set `aria-modal` instead, which costs nothing.
 */
export function hideOthers(): () => void {
  return () => {};
}
