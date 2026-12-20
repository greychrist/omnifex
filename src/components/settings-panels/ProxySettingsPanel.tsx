import React from "react";
import { ProxySettings } from "@/components/ProxySettings";
import type { ToastState } from "./types";

interface ProxySettingsPanelProps {
  setToast: (toast: ToastState | null) => void;
}

export const ProxySettingsPanel: React.FC<ProxySettingsPanelProps> = ({ setToast }) => (
  <ProxySettings setToast={setToast} />
);
