import React, { useState, useEffect } from "react";
import { Code, DollarSign, Gauge, Globe, List, MessageSquareText, Palette, Settings2, Users, type LucideIcon } from "lucide-react";
import { AccountSettings } from "@/components/AccountSettings";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ModelPricingEditor } from "@/components/ModelPricingEditor";
import { cn } from "@/lib/utils";
import { Toast, ToastContainer } from "@/components/ui/toast";
import { StorageTab } from "./StorageTab";
import { LogTab } from "./LogTab";
import { SystemPromptSettings } from "./settings-panels/SystemPromptSettings";
import { OmniFexCheckoutSetting } from "./settings-panels/OmniFexCheckoutSetting";
import { clearInitialSettingsTab, readInitialSettingsTab } from '@/lib/settingsInitialTab';
import {
  GeneralSettings,
  AppearanceSettings,
  ProxySettingsPanel,
  RateLimitsSettings,
  type ToastState,
} from "./settings-panels";
import { SaveStatusProvider, SaveStatusBanner } from "./settings-panels/saveStatus";

const MAIN_TABS: readonly SettingsTab[] = [
  { value: "general", label: "General", icon: Settings2 },
  { value: "appearance", label: "Chat appearance", icon: Palette },
  { value: "accounts", label: "Accounts", icon: Users },
  { value: "system_prompts", label: "System Prompts", icon: MessageSquareText },
  { value: "rate_limits", label: "Rate Limits", icon: Gauge },
  { value: "pricing", label: "Pricing", icon: DollarSign },
  { value: "proxy", label: "Proxy", icon: Globe },
];

const ADVANCED_TABS: readonly SettingsTab[] = [
  { value: "storage", label: "Developer", icon: Code },
  { value: "log", label: "Log", icon: List },
];

interface SettingsTab {
  value: string;
  label: string;
  icon: LucideIcon;
}

const tabTrigger = ({ value, label, icon: Icon }: SettingsTab) => (
  <TabsTrigger key={value} value={value} className="flex-auto gap-1.5 py-2 text-xs">
    <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
    {label}
  </TabsTrigger>
);

interface SettingsProps {
  onBack: () => void;
  className?: string;
}

export const Settings: React.FC<SettingsProps> = (props) => (
  <SaveStatusProvider>
    <SettingsContent {...props} />
  </SaveStatusProvider>
);

const SettingsContent: React.FC<SettingsProps> = ({
  className,
}) => {
  // Pure read: StrictMode double-invokes initializers, so consuming the seed here loses it.
  const [activeTab, setActiveTab] = useState<string>(readInitialSettingsTab);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    const handler = () => {
      // Warm path: the mount effect ran before App seeded it.
      clearInitialSettingsTab();
      setActiveTab('log');
    };
    window.addEventListener('log:focus-error-view', handler);
    return () => { window.removeEventListener('log:focus-error-view', handler); };
  }, []);

  // Consume once mounted so the seed can't hijack a later open. Idempotent under StrictMode.
  useEffect(() => { clearInitialSettingsTab(); }, []);

  return (
    <div className={cn("h-full overflow-y-auto", className)}>
      <div className="max-w-6xl mx-auto flex flex-col h-full">
      <div className="flex-1 flex flex-col overflow-hidden p-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} variant="framed" className="w-full flex flex-col flex-1 overflow-hidden">
            <div className="relative mt-4 mb-3 flex items-center gap-3 shrink-0">
              <TabsList className="flex flex-1 h-auto gap-0.5 p-1">
                {MAIN_TABS.map(tabTrigger)}
                <span aria-hidden className="mx-2 w-px self-stretch bg-muted-foreground/60" />
                <span className="relative w-0 self-stretch">
                  <span
                    className="absolute left-0 bottom-full mb-2.5 whitespace-nowrap text-[7px] leading-none font-extralight uppercase tracking-[0.12em] text-foreground/85"
                    style={{ fontFamily: "Geist, system-ui, sans-serif" }}
                  >
                    Advanced
                  </span>
                </span>
                {ADVANCED_TABS.map(tabTrigger)}
              </TabsList>
              <SaveStatusBanner className="absolute left-1/2 top-full mt-2 -translate-x-1/2" />
            </div>

            <div
              data-testid="settings-scroller"
              className={activeTab === "log" ? "flex-1 flex flex-col min-h-0 overflow-hidden" : "flex-1 overflow-y-auto -mx-2 px-2 pb-2"}
            >

            <TabsContent value="accounts" className="space-y-6">
              <AccountSettings />
            </TabsContent>

            <TabsContent value="appearance" className="space-y-6">
              <AppearanceSettings setToast={setToast} />
            </TabsContent>

            <TabsContent value="general" className="space-y-6">
              <GeneralSettings />
            </TabsContent>

            <TabsContent value="system_prompts" className="space-y-6">
              <SystemPromptSettings />
            </TabsContent>

            <TabsContent value="storage" className="space-y-6">
              <OmniFexCheckoutSetting />
              <StorageTab />
            </TabsContent>

            <TabsContent value="proxy">
              <ProxySettingsPanel setToast={setToast} />
            </TabsContent>

            <TabsContent value="rate_limits" className="space-y-6">
              <RateLimitsSettings setToast={setToast} />
            </TabsContent>

            <TabsContent value="pricing" className="space-y-6">
              <ModelPricingEditor />
            </TabsContent>

            <TabsContent value="log" className="flex-1 flex flex-col min-h-0">
              <LogTab />
            </TabsContent>
            </div>

          </Tabs>
        </div>
      </div>

      <ToastContainer>
        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onDismiss={() => { setToast(null); }}
          />
        )}
      </ToastContainer>
    </div>
  );
};
