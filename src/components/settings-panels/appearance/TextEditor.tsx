import React from "react";
import { SettingRow } from "@/components/ui/settings-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MODERN_ANSWER_SIZES,
  type FontSize,
  type FontWeight,
  type ModernFont,
  type ModernStyle,
  type Typography,
  type TypographyStyle,
} from "@/lib/messageRenderingConfig";
import type { Typeface } from "@/lib/typefaceCatalog";
import { TypefacePicker } from "./TypefacePicker";
import { Segmented } from "./Segmented";
import { EditorHeader } from "./KindEditor";

interface TextEditorProps {
  typography: Typography;
  onTypography: (next: Typography) => void;
  modern: ModernStyle;
  onModern: (next: ModernStyle) => void;
}

const FONT_OPTIONS: { value: ModernFont; label: string }[] = [
  { value: "geist", label: "Geist" },
  { value: "content", label: "Chat text typeface" },
];

const SIZES: { value: FontSize; label: string }[] = [
  { value: "xxs", label: "Extra extra small" },
  { value: "xs", label: "Extra small" },
  { value: "sm", label: "Small" },
  { value: "base", label: "Base" },
  { value: "lg", label: "Large" },
];

const WEIGHTS: { value: FontWeight; label: string }[] = [
  { value: "thin", label: "Thin" },
  { value: "extralight", label: "Extra light" },
  { value: "light", label: "Light" },
  { value: "normal", label: "Normal" },
  { value: "medium", label: "Medium" },
  { value: "semibold", label: "Semibold" },
  { value: "bold", label: "Bold" },
  { value: "extrabold", label: "Extra bold" },
  { value: "black", label: "Black" },
];

export const TextEditor: React.FC<TextEditorProps> = ({ typography, onTypography, modern, onModern }) => {
  const style = typography.content;
  const set = (next: TypographyStyle) => { onTypography({ ...typography, content: next }); };
  return (
    <section role="region" aria-label="Text settings">
      <EditorHeader label="Text" description="The text the chat is set in. The App font controls the rest of the app." />
      <SettingRow label="Answer font">
        <Segmented label="Font" value={modern.font} options={FONT_OPTIONS} onChange={(font) => { onModern({ ...modern, font }); }} />
      </SettingRow>
      <SettingRow label="Answer size">
        <Segmented
          label="Answer size"
          value={modern.answerSize}
          options={MODERN_ANSWER_SIZES.map((s) => ({ value: s, label: `${String(s)}px` }))}
          onChange={(answerSize) => { onModern({ ...modern, answerSize }); }}
        />
      </SettingRow>
      <SettingRow label="Typeface" htmlFor="chat-text-typeface" help="Chat text: prompts and Claude's markdown.">
        <div className="w-56 max-w-full">
          <TypefacePicker id="chat-text-typeface" value={style.typeface} onChange={(next: Typeface) => { set({ ...style, typeface: next }); }} />
        </div>
      </SettingRow>
      <SettingRow label="Size" htmlFor="chat-text-size">
        <div className="w-56 max-w-full">
          <Select value={style.size} onValueChange={(v) => { set({ ...style, size: v as FontSize }); }}>
            <SelectTrigger id="chat-text-size">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SIZES.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </SettingRow>
      <SettingRow label="Weight" htmlFor="chat-text-weight">
        <div className="w-56 max-w-full">
          <Select value={style.weight} onValueChange={(v) => { set({ ...style, weight: v as FontWeight }); }}>
            <SelectTrigger id="chat-text-weight">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WEIGHTS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </SettingRow>
    </section>
  );
};
