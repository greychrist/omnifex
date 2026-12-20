import React, { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SettingRow, SettingsCard } from "@/components/ui/settings-card";
import { api, CLI_REVIEW_REPO_DIR_SETTING_KEY } from "@/lib/api";
import { fireAndLog, logAndForget } from "@/lib/fireAndLog";
import { useSaveStatus } from "./saveStatus";

export const OmniFexCheckoutSetting: React.FC = () => {
  const { track } = useSaveStatus();
  const [dir, setDir] = useState("");
  const saved = useRef("");

  useEffect(() => {
    logAndForget("omnifex-checkout:load", (async () => {
      saved.current = (await api.getSetting(CLI_REVIEW_REPO_DIR_SETTING_KEY)) ?? "";
      setDir(saved.current);
    })());
  }, []);

  const save = async (next: string) => {
    setDir(next);
    if (next === saved.current) return;
    saved.current = next;
    await track(api.saveSetting(CLI_REVIEW_REPO_DIR_SETTING_KEY, next));
  };

  const browse = async () => {
    const paths = (await window.electronAPI.showOpenDialog({
      properties: ["openDirectory"],
      title: "Select your OmniFex source checkout",
    })) as string[] | null;
    if (paths?.[0]) await save(paths[0]);
  };

  return (
    <SettingsCard title="Changelog review" description="For working on OmniFex itself.">
      <SettingRow
        label="OmniFex checkout"
        htmlFor="cli-review-repo-dir"
        help="Where the changelog review runs from the Updates popover."
      >
        <div className="flex items-center gap-2">
          <Input
            id="cli-review-repo-dir"
            placeholder="Auto-detect"
            className="h-8 font-mono text-xs"
            value={dir}
            onChange={(e) => { setDir(e.target.value); }}
            onBlur={fireAndLog("omnifex-checkout:blur", () => save(dir.trim()))}
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0"
            onClick={fireAndLog("omnifex-checkout:click", browse)}
          >
            Browse…
          </Button>
        </div>
      </SettingRow>
    </SettingsCard>
  );
};
