import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ColorWell } from "@/components/ui/color-well";
import { Switch } from "@/components/ui/switch";
import { buildThemedColors } from "@/components/AccountBadge";
import { useOptionalTheme } from "@/contexts/ThemeContext";
import { IconPicker, ICON_MAP } from "./IconPicker";
import { SessionDefaultsRow } from "@/components/shared/SessionDefaultsRow";
import { platform, type BrowserInfo } from "@/lib/platform";
import { getSignInBrowser, setSignInBrowser } from "@/lib/signInBrowser";
import { CodexSignInModal } from "@/components/codex/CodexSignInModal";
import { useCodexAuthStatus } from "@/hooks/useCodexAuthStatus";
import {
  api,
  type Account,
  type AccountEngine,
  type SessionDefaults,
} from "@/lib/api";
import { FolderOpen, LogIn, LogOut, Check, MonitorSmartphone } from "lucide-react";

export interface AccountDialogSavePayload {
  name: string;
  configDir: string;
  engine: AccountEngine;
  subscriptionLabel: string;
  hasCost: boolean;
  color?: string;
  icon?: string;
  sessionDefaults?: SessionDefaults;
  /** Expected login email. null turns the session-start check off. */
  expectedEmail: string | null;
  /** The whole list: the page adds and removes path rules to match it. */
  folders: string[];
}

export interface AccountDialogProps {
  mode: "add" | "edit";
  account?: Account;
  open: boolean;
  onClose: () => void;
  onSave: (payload: AccountDialogSavePayload) => void;
  /** This account's path-rule prefixes. */
  folders?: string[];
  onDelete?: () => void;
}

async function pickFolder(defaultPath?: string): Promise<string | null> {
  try {
    const paths = (await window.electronAPI.showOpenDialog({
      properties: ["openDirectory"],
      title: "Select Folder",
      defaultPath: defaultPath || (await api.getHomeDirectory()),
    })) as string[] | null;
    return paths?.[0] ?? null;
  } catch {
    return null;
  }
}

const ENGINE_DEFAULTS: Record<
  AccountEngine,
  { permission: string; effort: string }
> = {
  claude: { permission: "acceptEdits", effort: "high" },
  codex: { permission: "workspace-edit", effort: "medium" },
};

export const AccountDialog: React.FC<AccountDialogProps> = ({
  mode,
  account,
  open,
  onClose,
  onSave,
  folders: initialFolders,
  onDelete,
}) => {
  const [name, setName] = useState("");
  const [configDir, setConfigDir] = useState("");
  const [engine, setEngine] = useState<AccountEngine>("claude");
  const [subscriptionLabel, setSubscriptionLabel] = useState("");
  const [hasCost, setHasCost] = useState(true);
  const [color, setColor] = useState("#3b82f6");
  const [icon, setIcon] = useState("user");

  const [expectedEmail, setExpectedEmail] = useState("");
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [detected, setDetected] = useState<string | null>(null);

  const [model, setModel] = useState("");
  const [effort, setEffort] = useState(ENGINE_DEFAULTS.claude.effort);
  const [remoteControl, setRemoteControl] = useState(false);
  const [folders, setFolders] = useState<string[]>(initialFolders ?? []);
  const [newFolder, setNewFolder] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const addFolder = (): void => {
    const next = newFolder.trim();
    if (!next) return;
    if (!folders.includes(next)) setFolders([...folders, next]);
    setNewFolder("");
  };
  const theme = useOptionalTheme();
  const [permission, setPermission] = useState(ENGINE_DEFAULTS.claude.permission);

  const showSignInBrowser = platform.isDesktop && engine === "claude";
  const [signInBrowser, setSignInBrowserChoice] = useState("");
  const [browsers, setBrowsers] = useState<BrowserInfo[]>([]);

  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showCodexSignIn, setShowCodexSignIn] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && account) {
      setName(account.name);
      setConfigDir(account.config_dir);
      setEngine(account.engine);
      setSubscriptionLabel(account.subscription_label ?? "");
      setHasCost(account.has_cost);
      setExpectedEmail(account.expected_email ?? "");
      setColor(account.color ?? "#3b82f6");
      setIcon(account.icon ?? "user");
      const sd = account.session_defaults ?? {};
      setModel(sd.model ?? "");
      setEffort(sd.effort ?? ENGINE_DEFAULTS[account.engine].effort);
      setPermission(sd.permissionMode ?? ENGINE_DEFAULTS[account.engine].permission);
      setRemoteControl(sd.remoteControl === true);
    } else {
      setName("");
      setConfigDir("");
      setEngine("claude");
      setSubscriptionLabel("");
      setHasCost(true);
      setExpectedEmail("");
      setColor("#3b82f6");
      setIcon("user");
      setModel("");
      setEffort(ENGINE_DEFAULTS.claude.effort);
      setPermission(ENGINE_DEFAULTS.claude.permission);
      setRemoteControl(false);
    }
  }, [open, mode, account]);

  useEffect(() => {
    if (!open || !showSignInBrowser) return;
    let cancelled = false;
    setSignInBrowserChoice("");
    platform.listBrowsers().then((list) => { if (!cancelled) setBrowsers(list); }, () => {});
    const dir = mode === "edit" ? account?.config_dir : undefined;
    if (dir) {
      void getSignInBrowser(dir).then((id) => { if (!cancelled) setSignInBrowserChoice(id ?? ""); });
    }
    return () => { cancelled = true; };
  }, [open, mode, account, showSignInBrowser]);

  useEffect(() => {
    if (mode !== "add") return;
    setEffort(ENGINE_DEFAULTS[engine].effort);
    setPermission(ENGINE_DEFAULTS[engine].permission);
  }, [engine, mode]);

  const codexAuth = useCodexAuthStatus(
    engine === "codex" && mode === "edit" ? configDir : null,
  );

  const handleSave = (): void => {
    if (showSignInBrowser && configDir) {
      setSignInBrowser(configDir, signInBrowser || null).catch((err: unknown) => {
        console.error("[AccountDialog] saving the sign-in browser failed:", err);
      });
    }
    onSave({
      name,
      configDir,
      engine,
      subscriptionLabel,
      hasCost,
      color,
      icon,
      expectedEmail: expectedEmail.trim() || null,
      folders: newFolder.trim() && !folders.includes(newFolder.trim()) ? [...folders, newFolder.trim()] : folders,
      sessionDefaults: {
        model: model || undefined,
        effort: (effort || undefined) as SessionDefaults["effort"],
        permissionMode: permission,
        ...(engine === 'claude' && remoteControl && { remoteControl: true }),
      },
    });
  };

  // The spawning probe, not the cheap file read: this is an explicit one-off action.
  const handleDetect = (): void => {
    if (!configDir) return;
    setDetecting(true);
    setDetectError(null);
    setDetected(null);
    void api
      .probeAccountAuthStatus(configDir)
      .then((status) => {
        if (status?.email) setExpectedEmail(status.email);
        setDetected(status?.email ? `Signed in as ${status.email}` : "Not signed in");
      })
      .catch(() => {
        setDetectError("Couldn't reach the Claude CLI.");
      })
      .finally(() => {
        setDetecting(false);
      });
  };

  const handleSignOut = (): void => {
    void api.codexLogout(configDir).catch((err: unknown) => {
      console.error("Failed to sign out of Codex:", err);
    });
  };

  const showCodexRow = engine === "codex" && mode === "edit";

  const IconComponent = ICON_MAP[icon] || ICON_MAP.user;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === "add" ? "Add account" : "Edit account"}</DialogTitle>
          <DialogDescription>
            One sign-in, its config directory, how it looks, and what its new sessions start with.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-x-6 gap-y-4 py-2 md:grid-cols-2">
          <section className="space-y-3">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Identity</h3>
          {mode === "add" && (
          <fieldset className="space-y-1">
            <legend className="text-xs text-muted-foreground">Engine</legend>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="account-engine"
                  aria-label="Claude"
                  checked={engine === "claude"}
                  onChange={() => { setEngine("claude"); }}
                />
                Claude
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="account-engine"
                  aria-label="Codex"
                  checked={engine === "codex"}
                  onChange={() => { setEngine("codex"); }}
                />
                Codex
              </label>
            </div>
          </fieldset>
          )}
          <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="account-name" className="text-xs text-muted-foreground">
              Name
            </label>
            <Input
              id="account-name"
              placeholder="Account name (e.g., personal)"
              value={name}
              onChange={(e) => { setName(e.target.value); }}
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="account-subscription" className="text-xs text-muted-foreground">
              Subscription label
            </label>
            <Input
              id="account-subscription"
              placeholder="e.g., Max, Pro, Plus"
              value={subscriptionLabel}
              onChange={(e) => { setSubscriptionLabel(e.target.value); }}
              className="h-8 text-sm"
            />
          </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="account-config-dir" className="text-xs text-muted-foreground">
              Config directory
            </label>
            <div className="flex gap-1">
              <Input
                id="account-config-dir"
                placeholder="Config directory (e.g., ~/.claude-personal)"
                value={configDir}
                onChange={(e) => { setConfigDir(e.target.value); }}
                className="h-8 text-sm flex-1"
              />
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2"
                title="Browse..."
                onClick={() => {
                  void pickFolder(configDir || undefined).then((folder) => {
                    if (folder) setConfigDir(folder);
                  });
                }}
              >
                <FolderOpen className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
          {engine === "claude" && (
            <div className="space-y-1">
              <label htmlFor="account-email" className="text-xs text-muted-foreground">
                Expected email
              </label>
              <div className="flex gap-2">
                <Input
                  id="account-email"
                  placeholder="you@example.com"
                  value={expectedEmail}
                  onChange={(e) => { setExpectedEmail(e.target.value); }}
                  autoComplete="off"
                  spellCheck={false}
                  className="h-8 text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0"
                  onClick={handleDetect}
                  disabled={detecting || !configDir}
                >
                  {detecting ? "Checking…" : "Use current sign-in"}
                </Button>
              </div>
              {detected && (
                <p data-testid="account-email-result" className="text-xs text-foreground/80">{detected}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {detectError ??
                  "Sessions warn if this config dir is signed in as someone else. Leave blank to skip the check."}
              </p>
            </div>
          )}
          {showSignInBrowser && (
            <div className="space-y-1">
              <label htmlFor="account-sign-in-browser" className="text-xs text-muted-foreground">
                Sign-in browser
              </label>
              <select
                id="account-sign-in-browser"
                value={signInBrowser}
                onChange={(e) => { setSignInBrowserChoice(e.target.value); }}
                className="h-8 w-full rounded-md border border-border bg-background px-2 text-sm"
              >
                <option value="">Default browser</option>
                {browsers.map((b) => (
                  <option key={b.bundleId} value={b.bundleId}>{b.name}</option>
                ))}
                {signInBrowser && !browsers.some((b) => b.bundleId === signInBrowser) && browsers.length > 0 && (
                  <option value={signInBrowser}>{`${signInBrowser} (not installed)`}</option>
                )}
              </select>
              <p className="text-[11px] text-muted-foreground">
                Claude and MCP sign-in pages for this account open here — pick the browser it is signed in with.
              </p>
            </div>
          )}
          </section>

          <section className="space-y-3">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Appearance</h3>
          <div className="flex items-center gap-3">
            <ColorWell label="Account color" value={color} onChange={setColor} />
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label={`Icon: ${icon}`}
              onClick={() => { setShowIconPicker(true); }}
              className="h-8 px-2"
            >
              {IconComponent ? <IconComponent className="w-4 h-4" /> : null}
              <span className="ml-2 text-xs">Icon: {icon}</span>
            </Button>
            <span
              data-testid="account-look-preview"
              className="ml-auto inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
              style={buildThemedColors(color, theme)}
            >
              {IconComponent ? <IconComponent className="h-[15px] w-[15px]" strokeWidth={2.2} /> : null}
              <span>{name.trim() || "Account"}</span>
              {subscriptionLabel.trim() && <span className="opacity-70">: {subscriptionLabel.trim()}</span>}
            </span>
          </div>
          <div data-testid="account-has-cost" className="flex items-center justify-between gap-3 text-sm">
            <span>Show cost, not usage limits</span>
            <Switch aria-label="Show cost, not usage limits" checked={hasCost} onCheckedChange={setHasCost} />
          </div>
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground pt-1">New sessions start with</h3>
          <SessionDefaultsRow
            engine={engine}
            model={model}
            setModel={setModel}
            effort={effort}
            setEffort={setEffort}
            permissionMode={permission}
            setPermissionMode={setPermission}
            configDir={configDir || undefined}
          />
          {engine === 'claude' && (
            <div className="space-y-1">
              <div data-testid="account-remote-default" className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2">
                  <MonitorSmartphone aria-hidden="true" className="h-4 w-4 text-emerald-400" />
                  <span>Remote Control on</span>
                </span>
                <Switch
                  aria-label="Remote Control on"
                  checked={remoteControl}
                  onCheckedChange={setRemoteControl}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Lists each new session on claude.ai so a phone can reach it.
              </p>
            </div>
          )}
          {showCodexRow && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg border border-border bg-muted/30">
                <div className="flex-1 min-w-0">
                  {codexAuth?.authenticated ? (
                    <span className="text-sm font-medium truncate">
                      {codexAuth.email ?? `Signed in (${codexAuth.mode ?? "oauth"})`}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">Not authenticated</span>
                  )}
                </div>
                {codexAuth?.authenticated ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={handleSignOut}
                  >
                    <LogOut className="w-3 h-3 mr-1" />
                    Sign out
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => { setShowCodexSignIn(true); }}
                  >
                    <LogIn className="w-3 h-3 mr-1" />
                    Sign in
                  </Button>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                OPENAI_API_KEY env var, if set, applies machine-wide to every
                Codex account.
              </p>
            </div>
          )}
          </section>
        </div>

        <section className="space-y-2 pt-3" data-testid="account-folders">
          <div className="flex items-baseline gap-3">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Folders</h3>
            <span className="text-[11px] text-muted-foreground">Projects inside these folders use this account.</span>
          </div>
          {folders.map((folder) => (
            <div key={folder} className="flex items-center gap-2 rounded-md bg-muted/30 py-1 pl-3 pr-1">
              <code className="min-w-0 flex-1 truncate text-xs">{folder}</code>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                aria-label={`Remove ${folder}`}
                onClick={() => { setFolders(folders.filter((f) => f !== folder)); }}
              >
                Remove
              </Button>
            </div>
          ))}
          <div className="flex gap-1">
            <Input
              aria-label="Folder to add"
              placeholder="~/path/where/repos/sit"
              value={newFolder}
              onChange={(e) => { setNewFolder(e.target.value); }}
              onKeyDown={(e) => { if (e.key === "Enter") addFolder(); }}
              className="h-8 flex-1 font-mono text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2"
              title="Browse..."
              aria-label="Browse for a folder to add"
              onClick={() => {
                void pickFolder(newFolder || undefined).then((folder) => {
                  if (folder) setNewFolder(folder);
                });
              }}
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-8" disabled={!newFolder.trim()} onClick={addFolder}>
              Add
            </Button>
          </div>
        </section>

        <DialogFooter className="sm:justify-between">
          {mode === "edit" && onDelete ? (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => {
                if (confirmDelete) onDelete();
                else setConfirmDelete(true);
              }}
            >
              {confirmDelete ? "Click again to delete" : "Delete account"}
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleSave}>
              <Check className="mr-2 h-4 w-4" />
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>

      <IconPicker
        value={icon}
        onSelect={setIcon}
        isOpen={showIconPicker}
        onClose={() => { setShowIconPicker(false); }}
      />

      {showCodexRow && (
        <CodexSignInModal
          open={showCodexSignIn}
          onClose={() => { setShowCodexSignIn(false); }}
          configDir={configDir}
        />
      )}
    </Dialog>
  );
};
