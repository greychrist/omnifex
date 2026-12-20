import React from "react";
import { ALL_KIND_RECORDS } from "@/lib/sampleTranscript";
import { modernCssVars, type MessageRenderingConfig, type ViewMode } from "@/lib/messageRenderingConfig";
import { transcriptItems } from "@/lib/transcriptItems";
import { modernTurnFooters } from "@/lib/modernTurnFooter";
import { MessageRenderingPreviewProvider } from "@/contexts/MessageRenderingContext";
import { ModernTranscriptItem, type ModernRowContext } from "@/components/transcript-modern/ModernTranscriptItem";
import { SettingsCard } from "@/components/ui/settings-card";
import { Segmented } from "./Segmented";

const PREVIEW_CTX: ModernRowContext = { tabId: "settings-turn-preview" };
const VIEWS: { value: ViewMode; label: string }[] = [
  { value: "standard", label: "Standard" },
  { value: "expanded", label: "Expanded" },
];

export const ModernTurnPreview: React.FC<{ config: MessageRenderingConfig }> = ({ config }) => {
  const [view, setView] = React.useState<ViewMode>("standard");
  const items = React.useMemo(() => transcriptItems(ALL_KIND_RECORDS, config, view), [config, view]);
  const footers = React.useMemo(() => modernTurnFooters(items, ALL_KIND_RECORDS, false), [items]);
  const vars = Object.fromEntries(
    Object.entries(modernCssVars(config.modern)).filter(([, v]) => v !== null),
  ) as React.CSSProperties;

  return (
    <SettingsCard
      title="Turn preview"
      description="A session with a record of every kind, as a session draws it. Standard leaves out what Messages hides; Expanded shows every record."
      actions={<Segmented label="Preview view" value={view} options={VIEWS} onChange={setView} />}
      bodyClassName="py-2.5"
    >
      <MessageRenderingPreviewProvider config={config}>
        <div className="modern-format space-y-4 rounded-md border border-border bg-background p-4" style={vars}>
          {items.map((item) => (
            <ModernTranscriptItem key={item.key} item={item} live={false} ctx={PREVIEW_CTX} footer={footers.get(item.key)} />
          ))}
        </div>
      </MessageRenderingPreviewProvider>
    </SettingsCard>
  );
};
