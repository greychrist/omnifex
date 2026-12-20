import React from "react";
import { Lock, Undo2 } from "lucide-react";
import type { KindStyle } from "@/lib/messageRenderingConfig";
import { Switch } from "@/components/ui/switch";
import { SettingRow } from "@/components/ui/settings-card";
import { IconPicker } from "./IconPicker";
import { ColorField } from "./ColorField";

export type KindEditorMode = "category" | "kind";

interface KindEditorProps {
  mode: KindEditorMode;
  label: string;
  description?: string;
  style: KindStyle;
  override?: Partial<KindStyle>;
  inheritedCategoryLabel?: string;
  /** An unset field falls back to this registry default, not the category. */
  builtIn?: Partial<KindStyle>;
  onChange: (patch: Partial<KindStyle>) => void;
  onClearField: (field: keyof KindStyle) => void;
  onReset: () => void;
  offersStandard?: boolean;
  offersColor?: boolean;
}

export const KindEditor: React.FC<KindEditorProps> = ({
  mode,
  label,
  description,
  style,
  override,
  inheritedCategoryLabel,
  builtIn,
  onChange,
  onClearField,
  onReset,
  offersStandard = true,
  offersColor = true,
}) => {
  const isKind = mode === "kind";
  const inherited = (field: keyof KindStyle) => isKind && override?.[field] === undefined;
  const from = inheritedCategoryLabel ?? "category";
  const hasDefault = (field: keyof KindStyle) => builtIn?.[field] !== undefined;

  return (
    <section role="region" aria-label={`${label} settings`}>
      <EditorHeader label={label} description={description}>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
        >
          <Undo2 className="h-3 w-3" />
          {isKind ? "Reset kind" : "Reset category"}
        </button>
      </EditorHeader>

      <SettingRow label="Icon">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-56 max-w-full">
            <IconPicker value={style.icon} onChange={(icon) => { onChange({ icon }); }} />
          </div>
          {isKind && !inherited("icon") && (
            <button
              type="button"
              onClick={() => { onClearField("icon"); }}
              className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              {hasDefault("icon") ? "Use default" : `Use ${from}'s`}
            </button>
          )}
        </div>
      </SettingRow>

      {offersColor && (
        <SettingRow label="Color">
          <ColorField
            name={label}
            unsetLabel={isKind && !hasDefault("accentColor") ? `${from}'s color` : "default"}
            value={isKind ? (override?.accentColor ?? null) : style.accentColor}
            fallback={isKind ? style.accentColor : undefined}
            onChange={(next) => {
              if (next === null) onClearField("accentColor");
              else onChange({ accentColor: next });
            }}
          />
        </SettingRow>
      )}

      {offersStandard && (
        <SettingRow
          label="Show in Standard"
          help={style.alwaysShown
            ? "A turn boundary: always shown."
            : isKind && inherited("standard")
              ? hasDefault("standard")
                ? `${style.standard ? "Shown" : "Hidden"} by default. Expanded always shows it.`
                : `Following ${from}. Expanded always shows it.`
              : "Expanded always shows it."}
        >
          <div className="flex items-center gap-2">
            <Switch
              aria-label="Show in Standard"
              checked={style.alwaysShown || style.standard}
              disabled={style.alwaysShown}
              onCheckedChange={(standard) => { onChange({ standard }); }}
            />
            {style.alwaysShown && <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}
          </div>
        </SettingRow>
      )}
    </section>
  );
};

export function EditorHeader({ label, description, children }: { label: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 pb-2">
      <h4 className="text-sm font-medium text-foreground">{label}</h4>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
      {children && <div className="ml-auto">{children}</div>}
    </div>
  );
}
