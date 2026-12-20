import { useState } from 'react';
import type { AccountEngine } from '@/lib/api';
import {
  MODEL_OPTIONS,
  EFFORT_OPTIONS,
  PERMISSION_OPTIONS,
  type DropdownOption,
} from '@/lib/sessionDefaultOptions';
import {
  EffortPicker,
  PermissionPicker,
  catalogEffortLevels,
  type EffortLevel,
} from '@/components/ControlBar';
import { FormModelPicker } from '@/components/ModelPicker';
import { useModelCatalog, pickModelOption } from '@/lib/modelCatalog';
import { SettingRow } from '@/components/ui/settings-card';

export interface SessionDefaultsRowProps {
  engine: AccountEngine;
  model: string;
  setModel: (v: string) => void;
  effort: string;
  setEffort: (v: string) => void;
  permissionMode: string;
  setPermissionMode: (v: string) => void;
  configDir?: string;
}

interface DropdownProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: DropdownOption[];
}

function Dropdown({ id, label, value, onChange, options }: DropdownProps) {
  return (
    <SettingRow label={label} htmlFor={id}>
      <select
        id={id}
        value={value}
        onChange={(e) => { onChange(e.target.value); }}
        className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm"
      >
        {options.map((opt) => (
          <option key={opt.id} value={opt.id} title={opt.description}>
            {opt.label}
          </option>
        ))}
      </select>
    </SettingRow>
  );
}

export function SessionDefaultsRow({
  engine,
  model,
  setModel,
  effort,
  setEffort,
  permissionMode,
  setPermissionMode,
  configDir,
}: SessionDefaultsRowProps) {
  const [modelOpen, setModelOpen] = useState(false);
  const [effortOpen, setEffortOpen] = useState(false);
  const [permsOpen, setPermsOpen] = useState(false);
  const { models, raw: modelCatalogRaw, refresh: refreshModels, refreshing: refreshingModels } = useModelCatalog(
    engine === 'claude' ? configDir : undefined,
  );

  if (engine === 'claude') {
    const selectedModelData = pickModelOption(model, models);
    const selectedRawModel = modelCatalogRaw.find((m) => m.value === model);
    const wrap = (label: string, node: React.ReactNode) => (
      <SettingRow label={label}>{node}</SettingRow>
    );
    return (
      <>
        {wrap('Model', (
          <FormModelPicker
            selectedModelData={selectedModelData}
            models={models}
            selectedModel={model}
            onSelect={setModel}
            open={modelOpen}
            onOpenChange={setModelOpen}
            onRefresh={refreshModels}
            refreshing={refreshingModels}
          />
        ))}
        {wrap('Effort', (
          <EffortPicker
            effort={effort as EffortLevel}
            onEffortChange={(level) => { setEffort(level); }}
            open={effortOpen}
            onOpenChange={setEffortOpen}
            variant="form"
            levels={catalogEffortLevels(selectedRawModel)}
          />
        ))}
        {wrap('Permissions', (
          <PermissionPicker
            permissionMode={permissionMode}
            onPermissionModeChange={setPermissionMode}
            open={permsOpen}
            onOpenChange={setPermsOpen}
            variant="form"
          />
        ))}
      </>
    );
  }

  return (
    <>
      <Dropdown
        id="session-defaults-model"
        label="Model"
        value={model}
        onChange={setModel}
        options={MODEL_OPTIONS[engine]}
      />
      <Dropdown
        id="session-defaults-effort"
        label="Effort"
        value={effort}
        onChange={setEffort}
        options={EFFORT_OPTIONS[engine]}
      />
      <Dropdown
        id="session-defaults-permissions"
        label="Permissions"
        value={permissionMode}
        onChange={setPermissionMode}
        options={PERMISSION_OPTIONS[engine]}
      />
    </>
  );
}
