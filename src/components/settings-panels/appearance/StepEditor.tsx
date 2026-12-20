import React from "react";
import { Undo2 } from "lucide-react";
import { DEFAULT_MODERN, type IconName, type ModernStepKind } from "@/lib/messageRenderingConfig";
import { SettingRow } from "@/components/ui/settings-card";
import { IconPicker } from "./IconPicker";
import { ColorField } from "./ColorField";
import { STEP_LABELS } from "./stepLabels";
import { EditorHeader } from "./KindEditor";

export const StepEditor: React.FC<{
  kind: ModernStepKind;
  icon: IconName;
  color: string | null;
  onIcon: (icon: IconName) => void;
  onColor: (color: string | null) => void;
}> = ({ kind, icon, color, onIcon, onColor }) => {
  const { label, hint } = STEP_LABELS[kind];
  const changed = icon !== DEFAULT_MODERN.stepIcons[kind];
  return (
    <section role="region" aria-label={`${label} step settings`}>
      <EditorHeader
        label={label}
        description={`A step in the work timeline: ${hint}. A color tints its icon and the line beside it when opened; a failed step stays red.`}
      />
      <SettingRow label="Icon">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-56 max-w-full">
            <IconPicker value={icon} onChange={onIcon} />
          </div>
          {changed && (
            <button
              type="button"
              onClick={() => { onIcon(DEFAULT_MODERN.stepIcons[kind]); }}
              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              <Undo2 className="h-3 w-3" />
              Reset icon
            </button>
          )}
        </div>
      </SettingRow>
      <SettingRow label="Color">
        <ColorField name={label} unsetLabel="built-in gray" value={color} onChange={onColor} />
      </SettingRow>
    </section>
  );
};
