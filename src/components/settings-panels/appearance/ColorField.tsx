import React, { useEffect, useState } from "react";
import { Undo2 } from "lucide-react";
import { isHexColor } from "@/lib/messageRenderingConfig";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ColorWell } from "@/components/ui/color-well";


export const ColorField: React.FC<{
  name: string;
  unsetLabel?: string;
  value: string | null;
  onChange: (next: string | null) => void;
  enabled?: boolean;
  onEnabledChange?: (next: boolean) => void;
  title?: string;
  fallback?: string;
}> = ({ name, unsetLabel = "theme default", value, onChange, enabled, onEnabledChange, title = `${name} color`, fallback }) => {
  const hasToggle = enabled !== undefined && onEnabledChange !== undefined;
  const off = hasToggle && !enabled;
  const lower = name.toLowerCase();
  // Local text so a half-typed hex is not bounced; only a valid one commits.
  const [text, setText] = useState(value ?? "");
  useEffect(() => { setText(value ?? ""); }, [value]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Label>{title}</Label>
          {hasToggle && (
            <label className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => { onEnabledChange(e.target.checked); }}
                aria-label={`${name} color enabled`}
                className="h-3 w-3 cursor-pointer accent-foreground"
              />
              Enabled
            </label>
          )}
        </div>
        {value !== null ? (
          <button
            type="button"
            onClick={() => { onChange(null); }}
            className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground underline underline-offset-2"
            aria-label={`Reset ${lower} color`}
          >
            <Undo2 className="h-3 w-3" />
            Reset to {unsetLabel}
          </button>
        ) : (
          <span className="text-[10px] text-muted-foreground/70 italic">{unsetLabel}</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <ColorWell
          label={`${name} color picker`}
          value={value ?? fallback ?? "#888888"}
          onChange={onChange}
          disabled={off}
        />
        <Input
          value={text}
          placeholder={fallback ? `${capitalize(unsetLabel)} · ${fallback}` : unsetLabel}
          onChange={(e) => {
            const v = e.target.value.trim();
            setText(v);
            if (isHexColor(v)) onChange(v.toLowerCase());
          }}
          className="font-mono text-xs h-9 min-w-0 flex-1"
          aria-label={`${name} color hex`}
          disabled={off}
        />
      </div>
    </div>
  );
};

function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
