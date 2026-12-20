import React, { useEffect, useState } from "react";
import { Undo2 } from "lucide-react";
import { isHexColor } from "@/lib/messageRenderingConfig";
import { Input } from "@/components/ui/input";
import { ColorWell } from "@/components/ui/color-well";

export const ColorField: React.FC<{
  name: string;
  unsetLabel?: string;
  value: string | null;
  onChange: (next: string | null) => void;
  disabled?: boolean;
  fallback?: string;
}> = ({ name, unsetLabel = "theme default", value, onChange, disabled = false, fallback }) => {
  const lower = name.toLowerCase();
  // Local text so a half-typed hex is not bounced; only a valid one commits.
  const [text, setText] = useState(value ?? "");
  useEffect(() => { setText(value ?? ""); }, [value]);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
      <ColorWell
        label={`${name} color picker`}
        value={value ?? fallback ?? "#888888"}
        onChange={onChange}
        disabled={disabled}
      />
      <Input
        value={text}
        placeholder={fallback ? `${capitalize(unsetLabel)} · ${fallback}` : unsetLabel}
        onChange={(e) => {
          const v = e.target.value.trim();
          setText(v);
          if (isHexColor(v)) onChange(v.toLowerCase());
        }}
        className="h-8 w-28 min-w-0 font-mono text-xs"
        aria-label={`${name} color hex`}
        disabled={disabled}
      />
      {value !== null ? (
        <button
          type="button"
          onClick={() => { onChange(null); }}
          className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
          aria-label={`Reset ${lower} color`}
        >
          <Undo2 className="h-3 w-3" />
          Reset to {unsetLabel}
        </button>
      ) : (
        <span className="whitespace-nowrap text-[11px] italic text-muted-foreground/70">{unsetLabel}</span>
      )}
    </div>
  );
};

function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
