import React, { useState, useEffect } from "react";
import { Volume2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SettingGroup, SettingRow, SettingsCard } from "@/components/ui/settings-card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  api,
  CLI_REVIEW_REPO_DIR_SETTING_KEY,
  CLI_AUTO_UPDATE_SETTING_KEY,
  type ClaudeInstallation,
} from "@/lib/api";
import { AutoRecapSettings } from "./AutoRecapSettings";
import { ClaudeVersionSelector } from "@/components/ClaudeVersionSelector";
import { useTheme } from "@/hooks";
import type { ThemeMode } from "@/contexts/ThemeContext";
import { useAppFont } from "@/contexts/AppFontContext";
import { useAutoScroll } from "@/contexts/AutoScrollContext";
import { useSessionGauges } from "@/contexts/SessionGaugesContext";
import {
  defaultValueForMode,
  resolveBudgetTokens,
  formatTokens,
} from "@/lib/contextPressure";
import { DEFAULT_CONTEXT_JUMP_TOKENS } from "@/lib/turnDelta";
import { APP_FONT_CHOICES } from "@/lib/typefaceCatalog";
import { TabPersistenceService } from "@/services/tabPersistence";
import { useMessageRenderingConfig } from "@/contexts/MessageRenderingContext";
import type { ViewMode } from "@/lib/messageRenderingConfig";
import { TabIndicatorsEditor } from "./TabIndicatorsEditor";
import { TabDensityControl } from "./TabDensityControl";
import { TabMaxWidthControl } from "./TabMaxWidthControl";
import { Segmented } from "./appearance/Segmented";
import { useSaveStatus } from "./saveStatus";
import { fireAndLog, logAndForget } from "@/lib/fireAndLog";
import {
  NOTIFICATION_SOUND_CHOICES,
  NOTIFICATION_SOUND_SETTING_KEYS,
  MOD_NOTIFICATIONS_SETTING_KEY,
  modNotificationsEnabled,
  DEFAULT_SUCCESS_SOUND,
  DEFAULT_ERROR_SOUND,
  normalizeNotificationSoundId,
  type NotificationSoundId,
} from "@/lib/notificationSounds";

const THEMES: { value: ThemeMode; label: string }[] = [
  { value: "gray", label: "Gray" },
  { value: "light", label: "Light" },
];

const CHAT_FORMATS: { value: ViewMode; label: string }[] = [
  { value: "standard", label: "Standard" },
  { value: "expanded", label: "Expanded" },
];

export const GeneralSettings: React.FC = () => {
  const { track } = useSaveStatus();
  const { theme, setTheme } = useTheme();
  const { appFont, setAppFont, isLoading: appFontLoading } = useAppFont();
  const { config, setConfig } = useMessageRenderingConfig();
  const { followPx, setFollowPx } = useAutoScroll();
  const [followDraft, setFollowDraft] = useState(String(followPx));

  useEffect(() => {
    setFollowDraft(String(followPx));
  }, [followPx]);

  const commitFollowPx = (next: number) => {
    if (next === followPx) return;
    void track(setFollowPx(next));
  };
  const {
    contextPressure,
    setContextPressure,
    cacheTimerEnabled,
    setCacheTimerEnabled,
    contextJump,
    setContextJump,
  } = useSessionGauges();
  const [pressureDraft, setPressureDraft] = useState(String(contextPressure.value));
  useEffect(() => {
    setPressureDraft(String(contextPressure.value));
  }, [contextPressure.value]);

  const commitPressureValue = () => {
    const parsed = Number.parseInt(pressureDraft, 10);
    const next = Number.isFinite(parsed)
      ? parsed
      : defaultValueForMode(contextPressure.mode);
    if (next === contextPressure.value) return;
    void track(setContextPressure({ ...contextPressure, value: next }));
  };

  const [jumpDraft, setJumpDraft] = useState(String(contextJump.thresholdTokens));
  useEffect(() => {
    setJumpDraft(String(contextJump.thresholdTokens));
  }, [contextJump.thresholdTokens]);

  const commitJumpTokens = () => {
    const parsed = Number.parseInt(jumpDraft, 10);
    const thresholdTokens = Number.isFinite(parsed) ? parsed : DEFAULT_CONTEXT_JUMP_TOKENS;
    if (thresholdTokens === contextJump.thresholdTokens) return;
    void track(setContextJump({ ...contextJump, thresholdTokens }));
  };

  const pressureExplanation = (() => {
    const describe = (limit: number, label: string) => {
      const budget = resolveBudgetTokens(contextPressure, limit);
      return `${label}: amber at ${formatTokens(Math.floor(budget * 0.8))}, compact at ${formatTokens(budget)}`;
    };
    return `${describe(1_000_000, "1M session")} · ${describe(200_000, "200k session")}.`;
  })();

  const [cliReviewRepoDir, setCliReviewRepoDir] = useState('');
  // Reads `=== 'true'`, not `!== 'false'`: a missing setting must mean off.
  const [cliAutoUpdate, setCliAutoUpdate] = useState(false);

  const [currentBinaryPath, setCurrentBinaryPath] = useState<string | null>(null);

  const [tabPersistenceEnabled, setTabPersistenceEnabled] = useState(true);
  const [startupIntroEnabled, setStartupIntroEnabled] = useState(true);
  const [successSound, setSuccessSound] = useState<NotificationSoundId>(DEFAULT_SUCCESS_SOUND);
  const [errorSound, setErrorSound] = useState<NotificationSoundId>(DEFAULT_ERROR_SOUND);
  const [modNotifications, setModNotifications] = useState(true);

  useEffect(() => {
    setTabPersistenceEnabled(TabPersistenceService.isEnabled());
    logAndForget('general-settings:load-claude-binary-path', (async () => {
      setCurrentBinaryPath(await api.getClaudeBinaryPath());
    })());
    logAndForget('general-settings:iife', (async () => {
      const pref = await api.getSetting('startup_intro_enabled');
      setStartupIntroEnabled(pref === null ? true : pref === 'true');
      const successRaw = await api.getSetting(NOTIFICATION_SOUND_SETTING_KEYS.success);
      setSuccessSound(normalizeNotificationSoundId(successRaw, DEFAULT_SUCCESS_SOUND));
      const errorRaw = await api.getSetting(NOTIFICATION_SOUND_SETTING_KEYS.error);
      setErrorSound(normalizeNotificationSoundId(errorRaw, DEFAULT_ERROR_SOUND));
      setModNotifications(modNotificationsEnabled(await api.getSetting(MOD_NOTIFICATIONS_SETTING_KEY)));
      savedCliReviewRepoDir.current = (await api.getSetting(CLI_REVIEW_REPO_DIR_SETTING_KEY)) ?? '';
      setCliReviewRepoDir(savedCliReviewRepoDir.current);
      setCliAutoUpdate((await api.getSetting(CLI_AUTO_UPDATE_SETTING_KEY)) === 'true');
    })());
  }, []);

  const selectClaudeInstallation = (installation: ClaudeInstallation) => {
    if (installation.path === currentBinaryPath) return;
    setCurrentBinaryPath(installation.path);
    void track(api.setClaudeBinaryPath(installation.path));
  };

  const savedCliReviewRepoDir = React.useRef('');

  const saveCliReviewRepoDir = async (next: string) => {
    setCliReviewRepoDir(next);
    if (next === savedCliReviewRepoDir.current) return;
    savedCliReviewRepoDir.current = next;
    await track(api.saveSetting(CLI_REVIEW_REPO_DIR_SETTING_KEY, next));
  };


  const browseForCliReviewRepoDir = async () => {
    const paths = (await window.electronAPI.showOpenDialog({
      properties: ['openDirectory'],
      title: 'Select your OmniFex source checkout',
    })) as string[] | null;
    if (paths?.[0]) await saveCliReviewRepoDir(paths[0]);
  };

  const saveSound = async (
    kind: 'success' | 'error',
    next: NotificationSoundId,
  ) => {
    const key = NOTIFICATION_SOUND_SETTING_KEYS[kind];
    const saved = await track(api.saveSetting(key, next));
    if (saved && next !== 'none') {
      void api.previewNotificationSound(next);
    }
  };

  const numberInput = "h-8 w-24 font-mono text-xs";
  const blurOnEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
  };

  const soundRow = (
    kind: 'success' | 'error',
    label: string,
    value: NotificationSoundId,
    fallback: NotificationSoundId,
    setValue: (next: NotificationSoundId) => void,
  ) => (
    <SettingRow sub label={label} htmlFor={`notif-sound-${kind}`}>
      <div className="flex items-center gap-1.5">
        <Select
          value={value}
          onValueChange={fireAndLog('general-settings:value-change', (v) => {
            const next = normalizeNotificationSoundId(v, fallback);
            setValue(next);
            void saveSound(kind, next);
          })}
        >
          <SelectTrigger id={`notif-sound-${kind}`} className="h-8 w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {NOTIFICATION_SOUND_CHOICES.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-8 p-0"
          disabled={value === 'none'}
          onClick={fireAndLog('general-settings:click', () => api.previewNotificationSound(value))}
          title="Play test sound"
          aria-label={`Play ${kind}`}
        >
          <Volume2 className="h-4 w-4" />
        </Button>
      </div>
    </SettingRow>
  );

  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-4">
        <SettingsCard title="Appearance">
          <SettingRow label="Theme">
            <Segmented
              label="Theme"
              value={theme}
              options={THEMES}
              onChange={(next) => { void track(setTheme(next)); }}
            />
          </SettingRow>
          <SettingRow
            label="App font"
            htmlFor="app-font"
            help="Sidebar, settings, dialogs and the project list. Chat text has its own font under Chats."
          >
            <Select
              value={appFont}
              onValueChange={(v) => { void track(setAppFont(v)); }}
              disabled={appFontLoading}
            >
              <SelectTrigger id="app-font" className="h-8 w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {APP_FONT_CHOICES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <span style={{ fontFamily: t.cssFamily }}>{t.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>
          <SettingRow
            label="Default chat view"
            help="The view a new session opens in. Each session can still switch."
          >
            <Segmented
              label="Default chat view"
              value={config.defaultViewMode}
              options={CHAT_FORMATS}
              onChange={(defaultViewMode) => { void track(setConfig({ ...config, defaultViewMode })); }}
            />
          </SettingRow>
        </SettingsCard>

        <SettingsCard title="Tabs">
          <SettingRow label="Remember open tabs" help="Restore your tabs when the app restarts.">
            <Switch
              aria-label="Remember open tabs"
              checked={tabPersistenceEnabled}
              onCheckedChange={(checked) => {
                setTabPersistenceEnabled(checked);
                void track(() => { TabPersistenceService.setEnabled(checked); });
              }}
            />
          </SettingRow>
          <SettingRow label="Welcome intro" help="A brief animation when the app launches.">
            <Switch
              aria-label="Show welcome intro on startup"
              checked={startupIntroEnabled}
              onCheckedChange={(checked) => {
                setStartupIntroEnabled(checked);
                void track(api.saveSetting('startup_intro_enabled', checked ? 'true' : 'false'));
              }}
            />
          </SettingRow>
          <SettingRow label="Tab strip" help="Compact is one line; the session name moves to the tooltip.">
            <TabDensityControl
              density={config.tabs.density}
              onChange={(density) => { void track(setConfig({ ...config, tabs: { ...config.tabs, density } })); }}
            />
          </SettingRow>
          <SettingRow label="Max tab width" help="Tabs grow to fit their names up to this width.">
            <TabMaxWidthControl
              maxWidth={config.tabs.maxWidth}
              onChange={(maxWidth) => { void track(setConfig({ ...config, tabs: { ...config.tabs, maxWidth } })); }}
            />
          </SettingRow>
        </SettingsCard>

        <SettingsCard title="Tab status indicators" description="The glyph in each tab. They always flash.">
          <TabIndicatorsEditor
            indicators={config.tabIndicators}
            onChange={(next) => { void track(setConfig({ ...config, tabIndicators: next })); }}
          />
        </SettingsCard>
      </div>

      <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-4">
        <SettingsCard title="Chat">
          <SettingRow
            label="Auto-scroll"
            htmlFor="autoscroll-follow"
            help="Follows new messages while you are this close to the bottom."
          >
            <div className="flex items-center gap-2">
              <Input
                id="autoscroll-follow"
                type="number"
                min={0}
                step={50}
                className={numberInput}
                value={followDraft}
                onChange={(e) => setFollowDraft(e.target.value)}
                onBlur={() => commitFollowPx(Number.parseInt(followDraft, 10) || 0)}
                onKeyDown={blurOnEnter}
              />
              <span className="text-xs text-muted-foreground">px from the bottom</span>
            </div>
          </SettingRow>
          <AutoRecapSettings />
        </SettingsCard>

        <SettingsCard title="Notifications">
          <SettingRow label="Sounds">
            <span className="text-xs text-muted-foreground">
              Played when a task finishes. Changing one previews it.
            </span>
          </SettingRow>
          <SettingGroup>
            {soundRow('success', 'Success', successSound, DEFAULT_SUCCESS_SOUND, setSuccessSound)}
            {soundRow('error', 'Error', errorSound, DEFAULT_ERROR_SOUND, setErrorSound)}
          </SettingGroup>
          <SettingRow
            label="Mod notifications"
            help="Lets mods raise macOS notifications. Off drops new ones."
          >
            <Switch
              aria-label="Notifications from mods"
              checked={modNotifications}
              onCheckedChange={(checked) => {
                setModNotifications(checked);
                void track(api.saveSetting(MOD_NOTIFICATIONS_SETTING_KEY, checked ? 'true' : 'false'));
              }}
            />
          </SettingRow>
        </SettingsCard>

        <SettingsCard title="Context & cache">
          <SettingRow
            label="Context budget"
            help={<>Meter turns amber at 80% of the budget; a <code>/compact</code> prompt appears at 100%.</>}
          >
            <Switch
              aria-label="Warn when context fills up"
              checked={contextPressure.enabled}
              onCheckedChange={fireAndLog('general-settings:checked-change', (checked) => {
                void track(setContextPressure({ ...contextPressure, enabled: checked }));
              })}
            />
          </SettingRow>
          <SettingGroup>
            <SettingRow sub label="Measured in" htmlFor="context-pressure-mode">
              <Select
                value={contextPressure.mode}
                disabled={!contextPressure.enabled}
                onValueChange={fireAndLog('general-settings:value-change', (v) => {
                  const mode = v === 'percent' ? 'percent' : 'tokens';
                  // Swap in that mode's default: the old number means nothing in the new unit.
                  void track(setContextPressure({
                    ...contextPressure,
                    mode,
                    value: defaultValueForMode(mode),
                  }));
                })}
              >
                <SelectTrigger id="context-pressure-mode" className="h-8 w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tokens">Absolute tokens</SelectItem>
                  <SelectItem value="percent">Percent of window</SelectItem>
                </SelectContent>
              </Select>
            </SettingRow>
            <SettingRow sub label="Compact at" htmlFor="context-pressure-value" help={pressureExplanation}>
              <div className="flex items-center gap-2">
                <Input
                  id="context-pressure-value"
                  type="number"
                  min={contextPressure.mode === 'percent' ? 1 : 1000}
                  max={contextPressure.mode === 'percent' ? 100 : undefined}
                  step={contextPressure.mode === 'percent' ? 5 : 10_000}
                  className={numberInput}
                  disabled={!contextPressure.enabled}
                  value={pressureDraft}
                  onChange={(e) => setPressureDraft(e.target.value)}
                  onBlur={commitPressureValue}
                  onKeyDown={blurOnEnter}
                />
                <span className="text-xs text-muted-foreground">
                  {contextPressure.mode === 'percent' ? '% of window' : 'tokens'}
                </span>
              </div>
            </SettingRow>
          </SettingGroup>
          <SettingRow
            label="Per-turn growth"
            help="Logs what each turn added and flags turns past the threshold, usually a skill or file load."
          >
            <Switch
              aria-label="Track per-turn context growth"
              checked={contextJump.enabled}
              onCheckedChange={fireAndLog('general-settings:checked-change', (checked) => {
                void track(setContextJump({ ...contextJump, enabled: checked }));
              })}
            />
          </SettingRow>
          <SettingGroup>
            <SettingRow sub label="Flag above" htmlFor="context-jump-tokens">
              <div className="flex items-center gap-2">
                <Input
                  id="context-jump-tokens"
                  type="number"
                  min={1000}
                  step={10_000}
                  className={numberInput}
                  disabled={!contextJump.enabled}
                  value={jumpDraft}
                  onChange={(e) => setJumpDraft(e.target.value)}
                  onBlur={commitJumpTokens}
                  onKeyDown={blurOnEnter}
                />
                <span className="text-xs text-muted-foreground">tokens</span>
              </div>
            </SettingRow>
          </SettingGroup>
          <SettingRow
            label="Cache countdown"
            help="Time left on the prompt cache, under the context gauge. TTL comes from the CLI’s last turn."
          >
            <Switch
              aria-label="Prompt cache countdown"
              checked={cacheTimerEnabled}
              onCheckedChange={fireAndLog('general-settings:checked-change', (checked) => {
                void track(setCacheTimerEnabled(checked));
              })}
            />
          </SettingRow>
        </SettingsCard>

        <SettingsCard title="Claude Code">
          <SettingRow label="Installation" htmlFor="claude-installation">
            <ClaudeVersionSelector
              selectedPath={currentBinaryPath}
              onSelect={selectClaudeInstallation}
              simplified={true}
              triggerId="claude-installation"
              // Saved on pick, so never auto-pick: a late auto-pick overwrote the saved path.
              autoSelect={false}
            />
          </SettingRow>
          {/* Off by default: it mutates a toolchain OmniFex doesn't own. */}
          <SettingRow
            label="Auto-update on launch"
            help={<>Runs <code>claude update</code> at startup. The CLI only updates itself in a terminal.</>}
          >
            <Switch
              aria-label="Auto-update Claude Code on launch"
              checked={cliAutoUpdate}
              onCheckedChange={fireAndLog('general-settings:checked-change', (checked) => {
                setCliAutoUpdate(checked);
                void track(api.saveSetting(CLI_AUTO_UPDATE_SETTING_KEY, checked ? 'true' : 'false'));
              })}
            />
          </SettingRow>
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
                value={cliReviewRepoDir}
                onChange={(e) => { setCliReviewRepoDir(e.target.value); }}
                onBlur={fireAndLog('general-settings:blur', () =>
                  saveCliReviewRepoDir(cliReviewRepoDir.trim()),
                )}
                onKeyDown={blurOnEnter}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0"
                onClick={fireAndLog('general-settings:click', browseForCliReviewRepoDir)}
              >
                Browse…
              </Button>
            </div>
          </SettingRow>
        </SettingsCard>
      </div>
    </div>
  );
};
