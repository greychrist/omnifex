import React from "react";
import type { TabDensity } from "@/lib/messageRenderingConfig";
import { Segmented } from "./appearance/Segmented";

const OPTIONS: { value: TabDensity; label: string }[] = [
  { value: "expanded", label: "Expanded" },
  { value: "compact", label: "Compact" },
];

export const TabDensityControl: React.FC<{
  density: TabDensity;
  onChange: (density: TabDensity) => void;
}> = ({ density, onChange }) => (
  <Segmented label="Tab strip" value={density} options={OPTIONS} onChange={onChange} />
);
