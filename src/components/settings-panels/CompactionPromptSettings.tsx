import React, { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { api } from '@/lib/api';
import { fireAndLog } from '@/lib/fireAndLog';
import {
  DEFAULT_POST_COMPACT_PROMPT,
  POST_COMPACT_ENABLED_SETTING_KEY,
  POST_COMPACT_PROMPT_SETTING_KEY,
} from '@/lib/postCompactPrompt';
import { usePromptTemplate } from './usePromptTemplate';
import { PromptTemplateEditor } from './PromptTemplateEditor';
import { useSaveStatus } from './saveStatus';
import { SettingRow, SettingsCard } from '@/components/ui/settings-card';
import { cn } from '@/lib/utils';

/** The switch is the only off: a blank template resolves to the shipped default. */
export const CompactionPromptSettings: React.FC = () => {
  const { track } = useSaveStatus();
  const { value, loading, isDefault, edit, resetToDefault } =
    usePromptTemplate(POST_COMPACT_PROMPT_SETTING_KEY, DEFAULT_POST_COMPACT_PROMPT);

  const [enabledLoading, setEnabledLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    let cancelled = false;
    api.getSetting(POST_COMPACT_ENABLED_SETTING_KEY)
      .then((stored) => { if (!cancelled) setEnabled(stored !== 'false'); })
      .catch(() => { if (!cancelled) setEnabled(true); })
      .finally(() => { if (!cancelled) setEnabledLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const handleEnabledChange = async (next: boolean) => {
    setEnabled(next);
    if (!(await track(api.saveSetting(POST_COMPACT_ENABLED_SETTING_KEY, next ? 'true' : 'false')))) {
      setEnabled(!next);
    }
  };

  return (
    <SettingsCard
      title="Compactions"
      description="A fresh turn sent right after a conversation is compacted."
      className="max-w-3xl"
    >
      {loading || enabledLoading ? (
        <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
          <Spinner /> Loading…
        </div>
      ) : (
        <>
          <SettingRow
            label="Post-compact prompt"
            help={<>After OmniFex's banner, a typed <code className="px-1 rounded bg-muted/60 font-mono">/compact</code> or Claude Code auto-compacting. Off sends nothing and keeps your edits.</>}
          >
            <Switch
              id="post-compact-enabled"
              checked={enabled}
              onCheckedChange={fireAndLog('compaction-prompt-settings:checked-change', handleEnabledChange)}
              aria-label="Send a prompt after compaction"
            />
          </SettingRow>
          <div className={cn('border-t border-border/70 pt-2 pb-1', !enabled && 'opacity-50 pointer-events-none')}>
            <PromptTemplateEditor
              value={value}
              onChange={edit}
              onReset={resetToDefault}
              isDefault={isDefault}
              aria-label="Post-compaction directive"
            />
            <p className="mt-2 text-[11px] text-muted-foreground">
              A compacted conversation is a summary, and a model working from it still answers
              confidently about specifics it no longer has. This prompt is sent exactly as
              written, with nothing appended.
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              The default ends by telling the model to carry on if it was mid-task. That also
              resumes work you deliberately interrupted before compacting; edit that line out to
              always re-prompt by hand.
            </p>
          </div>
        </>
      )}
    </SettingsCard>
  );
};
