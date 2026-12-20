import { useState, useEffect, useCallback, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { SettingGroup, SettingRow, SettingsCard } from '@/components/ui/settings-card';
import { Switch } from '@/components/ui/switch';
import { logAndForget } from "@/lib/fireAndLog";
import { api } from '@/lib/api';
import { useSaveStatus } from '@/components/settings-panels/saveStatus';

export interface ProxySettings {
  http_proxy: string | null;
  https_proxy: string | null;
  no_proxy: string | null;
  all_proxy: string | null;
  enabled: boolean;
}

interface ProxySettingsProps {
  setToast: (toast: { message: string; type: 'success' | 'error' } | null) => void;
}

const EMPTY: ProxySettings = {
  http_proxy: null,
  https_proxy: null,
  no_proxy: null,
  all_proxy: null,
  enabled: false,
};

const sameSettings = (a: ProxySettings, b: ProxySettings) =>
  (Object.keys(EMPTY) as (keyof ProxySettings)[]).every((k) => a[k] === b[k]);

/** The address saves on blur, so a half-typed URL is never applied. */
export function ProxySettings({ setToast }: ProxySettingsProps) {
  const { track } = useSaveStatus();
  const [settings, setSettings] = useState<ProxySettings>(EMPTY);
  const savedRef = useRef<ProxySettings>(EMPTY);

  const loadSettings = useCallback(async () => {
    try {
      const loadedSettings = await api.getProxySettings<ProxySettings>();
      setSettings(loadedSettings);
      savedRef.current = loadedSettings;
    } catch (error) {
      console.error('Failed to load proxy settings:', error);
      setToast({
        message: 'Failed to load proxy settings',
        type: 'error',
      });
    }
  }, [setToast]);

  useEffect(() => {
    logAndForget('proxy-settings:load-settings', loadSettings());
  }, [loadSettings]);

  const save = (next: ProxySettings) => {
    if (sameSettings(next, savedRef.current)) return;
    void track(api.saveProxySettings(next)).then((ok) => {
      if (ok) savedRef.current = next;
    });
  };

  const handleInputChange = (field: keyof ProxySettings, value: string) => {
    setSettings(prev => ({
      ...prev,
      [field]: value || null,
    }));
  };

  const addressRow = (
    field: Exclude<keyof ProxySettings, 'enabled'>,
    id: string,
    label: string,
    placeholder: string,
    help?: string,
  ) => (
    <SettingRow sub label={label} htmlFor={id} help={help}>
      <Input
        id={id}
        className="h-8 font-mono text-xs"
        placeholder={placeholder}
        value={settings[field] || ''}
        onChange={(e) => { handleInputChange(field, e.target.value); }}
        onBlur={() => { save(settings); }}
        disabled={!settings.enabled}
      />
    </SettingRow>
  );

  return (
    <SettingsCard title="Proxy" description="Routes Claude's API requests through a proxy.">
      <SettingRow label="Use a proxy" htmlFor="proxy-enabled">
        <Switch
          id="proxy-enabled"
          checked={settings.enabled}
          onCheckedChange={(checked) => {
            const next = { ...settings, enabled: checked };
            setSettings(next);
            save(next);
          }}
        />
      </SettingRow>
      <SettingGroup>
        {addressRow('http_proxy', 'http-proxy', 'HTTP Proxy', 'http://proxy.example.com:8080')}
        {addressRow('https_proxy', 'https-proxy', 'HTTPS Proxy', 'http://proxy.example.com:8080')}
        {addressRow('no_proxy', 'no-proxy', 'No Proxy', 'localhost,127.0.0.1,.example.com', 'Comma-separated hosts that skip the proxy.')}
        {addressRow('all_proxy', 'all-proxy', 'All Proxy', 'socks5://proxy.example.com:1080', 'Optional. Used for any protocol without its own proxy above.')}
      </SettingGroup>
    </SettingsCard>
  );
}
