import React from "react";
import { CARD_BORDER_RADIUS_MAX } from "@/lib/messageRenderingConfig";
import { SettingRow, SettingsCard } from "@/components/ui/settings-card";

interface CardShapeEditorProps {
  cardBorderOpacity: number;
  cardBorderRadius: number;
  onCardBorderOpacity: (pct: number) => void;
  onCardBorderRadius: (px: number) => void;
}

export const CardShapeEditor: React.FC<CardShapeEditorProps> = ({
  cardBorderOpacity,
  cardBorderRadius,
  onCardBorderOpacity,
  onCardBorderRadius,
}) => (
  <SettingsCard title="Card shape" description="Prompt, answer, question and permission cards.">
    <SettingRow label="Border opacity" htmlFor="card-border-opacity">
      <div className="flex max-w-[280px] items-center gap-2.5">
        <input
          id="card-border-opacity"
          type="range"
          min={0}
          max={100}
          step={5}
          value={cardBorderOpacity}
          aria-label="Card border opacity"
          onChange={(e) => { onCardBorderOpacity(parseInt(e.target.value, 10)); }}
          className="min-w-0 flex-1 cursor-pointer accent-foreground"
        />
        <span className="w-11 text-right font-mono text-xs text-muted-foreground">{cardBorderOpacity}%</span>
      </div>
    </SettingRow>
    <SettingRow label="Corner radius" htmlFor="card-border-radius">
      <div className="flex max-w-[280px] items-center gap-2.5">
        <input
          id="card-border-radius"
          type="range"
          min={0}
          max={CARD_BORDER_RADIUS_MAX}
          step={1}
          value={cardBorderRadius}
          aria-label="Card corner radius"
          onChange={(e) => { onCardBorderRadius(parseInt(e.target.value, 10)); }}
          className="min-w-0 flex-1 cursor-pointer accent-foreground"
        />
        <span className="w-11 text-right font-mono text-xs text-muted-foreground">{cardBorderRadius}px</span>
      </div>
    </SettingRow>
  </SettingsCard>
);
