import React, { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { fireAndLog } from "@/lib/fireAndLog";
import {
  api,
  PROMPT_TEMPLATE_SETTING_KEY,
  AUTO_ON_CLOSE_SETTING_KEY,
  ENABLED_SETTING_KEY,
} from '@/lib/api';
import { usePromptTemplate } from './usePromptTemplate';
import { PromptTemplateEditor } from './PromptTemplateEditor';
import { useSaveStatus } from './saveStatus';
import { SettingGroup, SettingRow, SettingsCard } from '@/components/ui/settings-card';

// Keep in sync with `DEFAULT_SUMMARY_PROMPT` in daemon/services/sessions-summary.ts.
const DEFAULT_SUMMARY_PROMPT = `You are summarizing a coding-assistant session for a developer's records.
Produce a one-line headline (8–14 words) and a 2–3 bullet points (< 50 words) that capture the THEMES of the session — what general area or capability was worked on, what the broader goals were, what kind of problem the user was trying to solve.

If nothing of note was done, just say so.  Nothing of note. or Testing functionality.

Stay at a higher level of abstraction. Do NOT list specific file names, function names, library names, line numbers, or step-by-step changes. Generalize:
- "Iterating on the session list UI" — not "edited SessionList.tsx to add pagination."
- "Improving the authentication flow" — not "added refresh-token logic to auth.ts:42."
- "Debugging a multi-account routing edge case" — not "fixed the path-rule resolver in accounts.ts."

The headline answers: "what kind of work was this?"
The paragraph answers: "what was the user generally trying to accomplish, and where did it land?"

No filler. No hedging. No code snippets.

Format your response EXACTLY:
<headline>...</headline>
<paragraph>...</paragraph>
`;

export const SummaryPromptSettings: React.FC = () => {
  const { track } = useSaveStatus();
  const prompt = usePromptTemplate(PROMPT_TEMPLATE_SETTING_KEY, DEFAULT_SUMMARY_PROMPT);

  const [switchesLoading, setSwitchesLoading] = useState(true);
  const [enabled, setEnabled] = useState<boolean>(true);
  const [autoOnClose, setAutoOnClose] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.getSetting(ENABLED_SETTING_KEY),
      api.getSetting(AUTO_ON_CLOSE_SETTING_KEY),
    ])
      .then(([storedEnabled, storedAuto]) => {
        if (cancelled) return;
        // Default-on when missing, matching the backend seed in `ensureDefaultSettings`.
        setEnabled(storedEnabled === null ? true : storedEnabled === 'true');
        setAutoOnClose(storedAuto === null ? true : storedAuto === 'true');
      })
      .catch(() => {
        if (cancelled) return;
        setEnabled(true);
        setAutoOnClose(true);
      })
      .finally(() => {
        if (!cancelled) setSwitchesLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const handleEnabledChange = async (next: boolean) => {
    setEnabled(next);
    if (!(await track(api.saveSetting(ENABLED_SETTING_KEY, next ? 'true' : 'false')))) {
      setEnabled(!next);
    }
  };

  const handleAutoOnCloseChange = async (next: boolean) => {
    setAutoOnClose(next);
    if (!(await track(api.saveSetting(AUTO_ON_CLOSE_SETTING_KEY, next ? 'true' : 'false')))) {
      setAutoOnClose(!next);
    }
  };

  const loading = prompt.loading || switchesLoading;

  return (
    <SettingsCard
      title="Session summaries"
      description="Shown on each session's row in place of its first message."
      className="max-w-3xl"
    >
      {loading ? (
        <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
          <Spinner /> Loading…
        </div>
      ) : (
        <>
          <SettingRow
            label="Summarize sessions"
            help="Off shows first-message previews and hides the refresh button."
          >
            <Switch
              id="sessions-summary-enabled"
              checked={enabled}
              onCheckedChange={fireAndLog('summary-prompt-settings:checked-change', handleEnabledChange)}
              aria-label="Enable session summaries"
            />
          </SettingRow>
          <div className={enabled ? '' : 'opacity-50 pointer-events-none'}>
            <SettingGroup>
              <SettingRow sub label="On leaving a session" help="Writes the summary without a click.">
                <Switch
                  id="sessions-summary-auto-on-close"
                  checked={autoOnClose}
                  onCheckedChange={fireAndLog('summary-prompt-settings:checked-change', handleAutoOnCloseChange)}
                  aria-label="Generate summaries automatically on session close"
                />
              </SettingRow>
            </SettingGroup>
            <div className="border-t border-border/70 pt-2 pb-1">
              <PromptTemplateEditor
                value={prompt.value}
                onChange={prompt.edit}
                onReset={prompt.resetToDefault}
                isDefault={prompt.isDefault}
                aria-label="Session summary prompt"
              />
              <p className="mt-2 text-[11px] text-muted-foreground">
                The transcript is appended for you, so leave out a
                <code className="mx-1 px-1 rounded bg-muted/60 font-mono">{'<transcript>'}</code>
                section. The reply must still use
                <code className="mx-1 px-1 rounded bg-muted/60 font-mono">{'<headline>'}</code>
                and
                <code className="mx-1 px-1 rounded bg-muted/60 font-mono">{'<paragraph>'}</code>
                tags, or it is treated as malformed and the cached summary stays as it was.
              </p>
            </div>
          </div>
        </>
      )}
    </SettingsCard>
  );
};
