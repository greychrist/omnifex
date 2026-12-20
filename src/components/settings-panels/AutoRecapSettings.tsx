import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SettingGroup, SettingRow } from "@/components/ui/settings-card";
import { api } from "@/lib/api";
import { fireAndLog } from "@/lib/fireAndLog";
import {
  AUTO_RECAP_DELAY_KEY,
  AUTO_RECAP_ENABLED_KEY,
  DEFAULT_AUTO_RECAP_MINUTES,
  autoRecapEnabled,
  autoRecapMinutes,
} from "@/lib/autoRecapSettings";
import { useSaveStatus } from "./saveStatus";

export function AutoRecapSettings() {
  const { track } = useSaveStatus();
  const [enabled, setEnabled] = useState(true);
  const [minutes, setMinutes] = useState(DEFAULT_AUTO_RECAP_MINUTES);
  const [draft, setDraft] = useState(String(DEFAULT_AUTO_RECAP_MINUTES));

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getSetting(AUTO_RECAP_ENABLED_KEY), api.getSetting(AUTO_RECAP_DELAY_KEY)])
      .then(([storedEnabled, storedDelay]) => {
        if (cancelled) return;
        setEnabled(autoRecapEnabled(storedEnabled));
        const m = autoRecapMinutes(storedDelay);
        setMinutes(m);
        setDraft(String(m));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const commitMinutes = () => {
    const next = Number(draft);
    if (!Number.isFinite(next) || next <= 0) {
      setDraft(String(minutes));
      return;
    }
    if (next === minutes) return;
    setMinutes(next);
    void track(api.saveSetting(AUTO_RECAP_DELAY_KEY, String(next)));
  };

  return (
    <>
      <SettingRow
        label="Recap idle sessions"
        help={<>Runs <code>/recap</code> once when a turn ends and you haven&apos;t replied. One short call on the session&apos;s model.</>}
      >
        <Switch
          aria-label="Recap idle sessions"
          checked={enabled}
          onCheckedChange={fireAndLog('auto-recap-settings:checked-change', (checked: boolean) => {
            setEnabled(checked);
            void track(api.saveSetting(AUTO_RECAP_ENABLED_KEY, checked ? 'true' : 'false'));
          })}
        />
      </SettingRow>
      <SettingGroup>
        <SettingRow sub label="Wait before recap" htmlFor="auto-recap-minutes">
          <div className="flex items-center gap-2">
            <Input
              id="auto-recap-minutes"
              type="number"
              min={1}
              step={1}
              className="h-8 w-24 font-mono text-xs"
              disabled={!enabled}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitMinutes}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
            <span className="text-xs text-muted-foreground">minutes</span>
          </div>
        </SettingRow>
      </SettingGroup>
    </>
  );
}
