import React from "react";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  TabIndicators,
  TabIndicatorKey,
  TabIndicatorSize,
  TabIndicatorStyle,
} from "@/lib/messageRenderingConfig";
import { resolveIndicatorColor } from "@/lib/tabIndicatorStyle";
import { IconPicker } from "@/components/settings-panels/appearance/IconPicker";
import { TabStatusGlyph } from "@/components/TabStatusGlyph";
import { cn } from "@/lib/utils";
import { ColorWell } from "@/components/ui/color-well";
import { SettingRow } from "@/components/ui/settings-card";

interface TabIndicatorsEditorProps {
  indicators: TabIndicators;
  onChange: (next: TabIndicators) => void;
}

const STATES: { key: TabIndicatorKey; label: string }[] = [
  { key: "error", label: "Error" },
  { key: "permission", label: "Permission request" },
  { key: "question", label: "Question waiting" },
  { key: "complete", label: "Completed" },
  { key: "cacheExpiring", label: "Prompt cache expiring" },
];

const SIZES: { value: TabIndicatorSize; label: string }[] = [
  { value: "sm", label: "Small" },
  { value: "md", label: "Medium" },
  { value: "lg", label: "Large" },
];

export const TabIndicatorsEditor: React.FC<TabIndicatorsEditorProps> = ({
  indicators,
  onChange,
}) => {
  const setState = (key: TabIndicatorKey, patch: Partial<TabIndicatorStyle>) => {
    onChange({ ...indicators, [key]: { ...indicators[key], ...patch } });
  };

  return (
    <>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="text-[11px] text-muted-foreground">
            <th scope="col" className="py-1.5 pr-2.5 font-normal">State</th>
            <th scope="col" className="w-44 py-1.5 pr-2.5 font-normal">Icon</th>
            <th scope="col" className="w-32 py-1.5 font-normal">Color</th>
          </tr>
        </thead>
        <tbody>
          {STATES.map(({ key, label }) => (
            <tr key={key} className="border-t border-border/70">
              <th scope="row" className="py-1 pr-2.5 font-normal">
                <span className="flex items-center gap-2 text-[13px] text-foreground/90">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                    <TabStatusGlyph
                      style={indicators[key]}
                      indicators={indicators}
                      ariaLabel={`${label} preview`}
                    />
                  </span>
                  {label}
                </span>
              </th>
              <td className="w-44 py-1 pr-2.5">
                <IconPicker
                  value={indicators[key].icon}
                  onChange={(icon) => { setState(key, { icon }); }}
                />
              </td>
              <td className="w-32 py-1">
                <span className="flex items-center gap-2">
                  <ColorWell
                    label={`${label} color`}
                    value={resolveIndicatorColor(indicators[key].color)}
                    onChange={(color) => { setState(key, { color }); }}
                  />
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {resolveIndicatorColor(indicators[key].color)}
                  </span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-1.5 border-t border-border">
        <SettingRow label="Size" htmlFor="tab-indicator-size">
          <Select
            value={indicators.size}
            onValueChange={(v) => { onChange({ ...indicators, size: v as TabIndicatorSize }); }}
          >
            <SelectTrigger id="tab-indicator-size" className="h-8 w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SIZES.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingRow>
        <SettingRow label="Bordered chip">
          <Switch
            aria-label="Bordered chip"
            checked={indicators.bordered}
            onCheckedChange={(v) => { onChange({ ...indicators, bordered: v }); }}
          />
        </SettingRow>
        <SettingRow
          label="Background opacity"
          htmlFor="tab-indicator-bg-opacity"
          help="Applies only with a bordered chip."
        >
          <div className={cn("flex w-full max-w-64 items-center gap-2", !indicators.bordered && "opacity-50")}>
            <input
              id="tab-indicator-bg-opacity"
              type="range"
              min={0}
              max={100}
              step={5}
              value={indicators.bgOpacity}
              onChange={(e) => { onChange({ ...indicators, bgOpacity: parseInt(e.target.value, 10) }); }}
              disabled={!indicators.bordered}
              className="flex-1 cursor-pointer disabled:cursor-not-allowed accent-foreground"
            />
            <span className="w-10 text-right font-mono text-caption text-muted-foreground">
              {indicators.bgOpacity}%
            </span>
          </div>
        </SettingRow>
      </div>
    </>
  );
};
