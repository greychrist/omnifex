import React from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TYPEFACE_CATALOG, type FamilyTag, type Typeface } from "@/lib/typefaceCatalog";

interface TypefacePickerProps {
  id?: string;
  value: Typeface;
  onChange: (next: Typeface) => void;
  /** e.g. `['mono']` for the terminal: non-mono fonts break xterm's column grid. */
  families?: readonly FamilyTag[];
}

const GROUP_ORDER: { tag: FamilyTag; label: string }[] = [
  { tag: "sans", label: "Sans" },
  { tag: "display-sans", label: "Display" },
  { tag: "serif", label: "Serif" },
  { tag: "humanist", label: "Humanist" },
  { tag: "mono", label: "Mono" },
];

export const TypefacePicker: React.FC<TypefacePickerProps> = ({
  id,
  value,
  onChange,
  families,
}) => {
  const visibleGroups = families
    ? GROUP_ORDER.filter((g) => families.includes(g.tag))
    : GROUP_ORDER;
  return (
    <Select value={value} onValueChange={(v) => { onChange(v as Typeface); }}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {visibleGroups.map((group) => {
            const items = TYPEFACE_CATALOG.filter((t) => t.family === group.tag);
            if (items.length === 0) return null;
            return (
              <SelectGroup key={group.tag}>
                <SelectLabel>{group.label}</SelectLabel>
                {items.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    <span style={{ fontFamily: t.cssFamily }}>{t.label}</span>
                  </SelectItem>
                ))}
              </SelectGroup>
            );
          })}
        </SelectContent>
      </Select>
  );
};
