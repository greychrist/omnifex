import React, { useState, useEffect, useCallback } from 'react';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { SettingGroup, SettingRow, SettingsCard } from '@/components/ui/settings-card';
import { api, type RateLimitSettings } from '@/lib/api';
import type { SettingsPanelProps } from './types';
import { useSaveStatus } from './saveStatus';

const DEFAULT_THRESHOLDS = '75, 90';

function thresholdsToText(values: number[] | undefined): string {
  if (!values || values.length === 0) return '';
  return values.join(', ');
}

function parseThresholds(text: string): number[] | null {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const parts = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  const nums: number[] = [];
  for (const p of parts) {
    const n = Number(p);
    if (!Number.isFinite(n) || n < 1 || n > 99) return null;
    nums.push(Math.round(n));
  }
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

export const RateLimitsSettings: React.FC<SettingsPanelProps> = ({ setToast }) => {
  const [settings, setSettings] = useState<RateLimitSettings | null>(null);
  const [fiveHourText, setFiveHourText] = useState<string>(DEFAULT_THRESHOLDS);
  const [sevenDayText, setSevenDayText] = useState<string>(DEFAULT_THRESHOLDS);
  const [fiveHourError, setFiveHourError] = useState<string | null>(null);
  const [sevenDayError, setSevenDayError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.getRateLimitSettings()
      .then((s) => {
        if (cancelled) return;
        setSettings(s);
        setFiveHourText(thresholdsToText(s.five_hour_thresholds_pct));
        setSevenDayText(thresholdsToText(s.seven_day_thresholds_pct));
      })
      .catch((err: unknown) => {
        console.error('[settings] failed to load rate-limit settings:', err);
        setToast({ message: 'Could not load rate-limit settings', type: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [setToast]);

  const { track } = useSaveStatus();
  const persist = useCallback(
    (partial: Partial<RateLimitSettings>) =>
      track(api.updateRateLimitSettings(partial).then(setSettings)),
    [track],
  );

  const handleFiveHourBlur = useCallback(() => {
    const parsed = parseThresholds(fiveHourText);
    if (parsed === null) {
      setFiveHourError('Use comma-separated whole numbers between 1 and 99 (e.g. "75, 90").');
      return;
    }
    setFiveHourError(null);
    setFiveHourText(thresholdsToText(parsed));
    if (settings && thresholdsToText(parsed) === thresholdsToText(settings.five_hour_thresholds_pct)) return;
    void persist({ five_hour_thresholds_pct: parsed });
  }, [fiveHourText, persist, settings]);

  const handleSevenDayBlur = useCallback(() => {
    const parsed = parseThresholds(sevenDayText);
    if (parsed === null) {
      setSevenDayError('Use comma-separated whole numbers between 1 and 99.');
      return;
    }
    setSevenDayError(null);
    setSevenDayText(thresholdsToText(parsed));
    if (settings && thresholdsToText(parsed) === thresholdsToText(settings.seven_day_thresholds_pct)) return;
    void persist({ seven_day_thresholds_pct: parsed });
  }, [sevenDayText, persist, settings]);

  if (!settings) {
    return (
      <SettingsCard title="Rate-limit notifications">
        <p className="py-2 text-xs text-muted-foreground">Loading…</p>
      </SettingsCard>
    );
  }

  return (
    <SettingsCard
      title="Rate-limit notifications"
      description="From the rate-limit signals Claude Code reports as sessions run."
    >
      <SettingRow
        label="Notify"
        help="Off still tracks usage for the in-app meter; it only stops macOS notifications."
      >
        <Switch
          aria-label="Notify"
          checked={settings.notifications_enabled}
          onCheckedChange={(checked) => void persist({ notifications_enabled: checked })}
        />
      </SettingRow>
      <SettingRow
        label="5-hour thresholds"
        htmlFor="rate-limit-five-hour"
        help={fiveHourError
          ? <span className="text-destructive">{fiveHourError}</span>
          : 'Percent of the window, comma-separated. Fires once per threshold, and only if your plan reports a 5-hour window.'}
      >
        <Input
          id="rate-limit-five-hour"
          value={fiveHourText}
          onChange={(e) => { setFiveHourText(e.target.value); }}
          onBlur={handleFiveHourBlur}
          placeholder={DEFAULT_THRESHOLDS}
          className="h-8 w-40"
        />
      </SettingRow>
      <SettingRow label="7-day alerts" help="Also notify as the weekly window fills.">
        <Switch
          aria-label="7-day alerts"
          checked={settings.seven_day_notifications_enabled}
          onCheckedChange={(checked) =>
            void persist({ seven_day_notifications_enabled: checked })
          }
        />
      </SettingRow>
      <SettingGroup>
        <SettingRow
          sub
          label="7-day thresholds"
          htmlFor="rate-limit-seven-day"
          help={sevenDayError ? <span className="text-destructive">{sevenDayError}</span> : undefined}
        >
          <Input
            id="rate-limit-seven-day"
            value={sevenDayText}
            onChange={(e) => { setSevenDayText(e.target.value); }}
            onBlur={handleSevenDayBlur}
            placeholder={DEFAULT_THRESHOLDS}
            className="h-8 w-40"
            disabled={!settings.seven_day_notifications_enabled}
          />
        </SettingRow>
      </SettingGroup>
      <p className="border-t border-border/70 py-2 text-xs leading-relaxed text-muted-foreground">
        An <code className="font-mono">allowed_warning</code> or <code className="font-mono">rejected</code> status
        from Claude Code always notifies, whatever the thresholds.
      </p>
    </SettingsCard>
  );
};
