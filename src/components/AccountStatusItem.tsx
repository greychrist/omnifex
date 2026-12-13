import * as React from "react";
import { ReadoutLabel } from '@/components/ui/readout-label';
import { User, Clock, CalendarDays, CalendarClock, DollarSign } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RateLimitSnapshot } from "@/lib/api";
import { useAccounts } from "@/contexts/AccountsContext";
import { useTheme } from "@/hooks";
import { Popover } from "@/components/ui/popover";
import { InlineDivider } from "@/components/ui/inline-divider";
import { ICON_MAP } from "./IconPicker";
import { accountShield, buildThemedColors, fallbackTextColor } from "./AccountBadge";
import { useAccountDetailsPopover, type AccountDetailsInputs } from "./AccountDetails";
import { rateLimitPctAlert, rateLimitPctColor } from "./claude-code-session/RateLimitWidget";
import { formatCost } from "./claude-code-session/CostWidget";
import { UsageDetailPopover } from "./claude-code-session/UsageDetailPopover";
import type { AccountUsage } from "@/hooks/useAccountUsage";
import { loginExpiryColor } from "@/lib/loginExpiry";

export interface AccountStatusItemProps extends AccountDetailsInputs {
  hasCost?: boolean;
  usage: AccountUsage;
  fiveHourRateLimit?: RateLimitSnapshot | null;
  sevenDayRateLimit?: RateLimitSnapshot | null;
  remote?: React.ReactNode;
}

export function AccountStatusItem({
  hasCost,
  usage,
  fiveHourRateLimit = null,
  sevenDayRateLimit = null,
  remote,
  ...detailInputs
}: AccountStatusItemProps): React.JSX.Element {
  const { accountName, verification, sessionAuthFailure = null } = detailInputs;
  const { getColor, getIcon, getAccountType } = useAccounts();
  const { theme } = useTheme();
  const details = useAccountDetailsPopover(detailInputs);
  const [usageOpen, setUsageOpen] = React.useState(false);

  const color = getColor(accountName);
  const type = getAccountType(accountName);
  const icon = getIcon(accountName);
  const Icon = (icon && ICON_MAP[icon]) || User;
  const shield = accountShield(verification?.status, sessionAuthFailure !== null);
  const expiry = details.loginExpiry?.alert ? details.loginExpiry : null;
  const expiryLabel = expiry
    ? expiry.level === "expired" ? "stored sign-in expired" : `sign-in ends ${expiry.relative}`
    : null;

  return (
    <span className="flex items-center gap-1.5">
      <Popover
        open={details.open}
        onOpenChange={details.onOpenChange}
        align="end"
        side="bottom"
        className="w-96"
        trigger={
          <button
            type="button"
            aria-label={`account ${accountName}${shield ? `, ${shield.label}` : ""}${expiryLabel ? `, ${expiryLabel}` : ""}`}
            title="Click for account details"
            className={cn(
              "flex items-center gap-1 rounded hover:bg-muted/60",
              !color && fallbackTextColor(accountName),
            )}
            style={color ? { color: buildThemedColors(color, theme).color } : undefined}
          >
            <Icon className="h-3.5 w-3.5" />
            <ReadoutLabel>account</ReadoutLabel>
            <span data-testid="account-item-name">
              {accountName}
              {type && `: ${type}`}
            </span>
            {shield && (
              <shield.Icon
                role="img"
                aria-label={shield.label}
                className={cn("h-3.5 w-3.5", shield.className)}
                strokeWidth={2.4}
              />
            )}
            {expiry && expiryLabel && (
              <CalendarClock
                role="img"
                aria-label={expiryLabel}
                className={cn(
                  "h-3.5 w-3.5",
                  loginExpiryColor(expiry.level),
                  expiry.level !== "warning" && "animate-pulse",
                )}
                strokeWidth={2.4}
              />
            )}
          </button>
        }
        content={details.content}
      />
      {details.signInModal}
      {remote && (
        <>
          <InlineDivider data-testid="account-remote-divider" />
          {remote}
        </>
      )}
      <InlineDivider data-testid="account-usage-divider" />
      <UsageDetailPopover
        open={usageOpen}
        onOpenChange={setUsageOpen}
        data={usage.data}
        loading={usage.loading}
        onRefresh={() => void usage.refresh()}
        sessionCost={hasCost ? usage.sessionCost : null}
        trigger={
          hasCost ? (
            <CostReadout cost={usage.sessionCost} loading={usage.loading} />
          ) : (
            <RateLimitReadout fiveHour={fiveHourRateLimit} sevenDay={sevenDayRateLimit} />
          )
        }
      />
    </span>
  );
}

const USAGE_BUTTON = "flex items-center gap-1 rounded hover:bg-muted/60";

function UsageLabel({ text }: { text: "usage" | "cost" }): React.JSX.Element {
  return <ReadoutLabel data-testid="usage-label">{text}</ReadoutLabel>;
}

function pctOf(snapshot: RateLimitSnapshot | null): number | null {
  return snapshot?.utilization == null ? null : Math.max(0, Math.min(100, snapshot.utilization));
}

function WindowPct({
  snapshot,
  Icon,
  testId,
}: {
  snapshot: RateLimitSnapshot | null;
  Icon: typeof Clock;
  testId: string;
}): React.JSX.Element {
  const pct = pctOf(snapshot);
  const rejected = snapshot?.status === "rejected";
  return (
    <span className="flex items-center gap-1">
      <Icon className={cn("h-3 w-3", rejected && "text-red-400")} />
      <span
        data-testid={testId}
        className={cn(rateLimitPctColor(pct, rejected), rateLimitPctAlert(pct, rejected) && "animate-pulse")}
      >
        {pct == null ? "—" : `${pct.toFixed(0)}%`}
      </span>
    </span>
  );
}

function RateLimitReadout({
  fiveHour,
  sevenDay,
}: {
  fiveHour: RateLimitSnapshot | null;
  sevenDay: RateLimitSnapshot | null;
}): React.JSX.Element {
  const describe = (label: string, s: RateLimitSnapshot | null): string => {
    const pct = pctOf(s);
    return `${label}: ${pct == null ? "no data yet" : `${pct.toFixed(1)}%`}`;
  };
  const week = describe("Current week (7d)", sevenDay);
  return (
    <button
      type="button"
      aria-label={fiveHour ? "usage, current session and week" : "usage, current week"}
      title={fiveHour ? `${describe("Current session (5h)", fiveHour)}\n${week}` : week}
      className={cn(USAGE_BUTTON, "gap-2")}
    >
      <UsageLabel text="usage" />
      {fiveHour && <WindowPct snapshot={fiveHour} Icon={Clock} testId="account-item-usage" />}
      <WindowPct snapshot={sevenDay} Icon={CalendarDays} testId="account-item-usage-week" />
    </button>
  );
}

function CostReadout({
  cost,
  loading,
}: {
  cost: AccountUsage["sessionCost"];
  loading: boolean;
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label="cost, this session"
      title={cost ? `Session cost: ${cost.estimated ? "~" : ""}${formatCost(cost.totalUsd)}` : "No session cost yet"}
      className={cn(USAGE_BUTTON, loading && "opacity-60")}
    >
      <UsageLabel text="cost" />
      <DollarSign className="h-3.5 w-3.5" />
      <span data-testid="account-item-usage">
        {cost ? `${cost.estimated ? "~" : ""}${formatCost(cost.totalUsd).slice(1)}` : "—"}
      </span>
    </button>
  );
}
