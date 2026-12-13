import React, { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  api,
  type Account,
  type AccountEngine,
  type PathRule,
} from "@/lib/api";
import { AccountBadge } from "@/components/AccountBadge";
import { AccountAuthButtons } from "@/components/AccountDetails";
import { ClaudeSignInModal } from "@/components/ClaudeSignInModal";
import { announceAccountSignedIn } from "@/lib/accountSignIn";
import { useAccounts } from "@/contexts/AccountsContext";
import { useAccountVerdict } from "@/hooks/useAccountVerdict";
import { useLoginExpiry } from "@/hooks/useLoginExpiry";
import { formatLoginExpiryDate, loginExpiryColor } from "@/lib/loginExpiry";
import { Plus, ShieldCheck, ShieldAlert, ShieldQuestion, MonitorSmartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { fireAndLog, logAndForget } from "@/lib/fireAndLog";
import { useSaveStatus } from "@/components/settings-panels/saveStatus";
import {
  AccountDialog,
  type AccountDialogSavePayload,
} from "@/components/AccountDialog";

const MATCH_REASON: Record<string, string> = {
  override: 'because this project is pinned to it',
  path_rule: 'because the project is inside one of its folders',
  on_disk: 'because its config directory already holds this project\'s history',
};

const EnginePill: React.FC<{ engine: AccountEngine }> = ({ engine }) => (
  <span
    className={cn(
      "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide",
      engine === "codex"
        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
        : "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    )}
  >
    {engine === "codex" ? "Codex" : "Claude"}
  </span>
);

const ROW_LABEL = "text-[10px] font-semibold uppercase tracking-wider text-muted-foreground pt-0.5";

const AccountCard: React.FC<{
  account: Account;
  folders: string[];
  onEdit: (account: Account) => void;
}> = ({ account, folders, onEdit }) => {
  // The verdict is computed in main (`classifyIdentity`); this row only renders it.
  const { verdict, loaded, error, recheck } = useAccountVerdict(
    account.expected_email ? account.config_dir : null,
  );
  const expected = account.expected_email;
  const detected = verdict?.detected ?? null;
  // Codex keeps its own sign-in; `claude auth status` knows nothing of it.
  const { state: expiry, refresh: refreshExpiry } = useLoginExpiry(account.engine === 'codex' ? null : account.config_dir);
  const [signInOpen, setSignInOpen] = useState(false);
  const recheckSignIn = (): void => {
    recheck();
    refreshExpiry();
  };

  // Render the passing case too, so "verified" and "never ran" differ. A failed read is not `signed-out`.
  const status: 'verified' | 'mismatch' | 'signed-out' | 'error' | null = !expected
    ? null
    : error
      ? 'error'
      : !loaded
        ? null
        : verdict?.status === 'verified'
          ? 'verified'
          : verdict?.status === 'mismatch'
            ? 'mismatch'
            : verdict?.status === 'signed-out'
              ? 'signed-out'
              : 'error';

  const defaults = account.session_defaults ?? {};
  const summary = [defaults.model, defaults.effort && `${defaults.effort} effort`, defaults.permissionMode].filter(Boolean);
  const isClaude = account.engine !== 'codex';

  return (
    <section
      data-testid="account-card"
      aria-label={`${account.name} account`}
      className="flex flex-col rounded-lg border border-border bg-muted/30"
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <AccountBadge name={account.name} color={account.color} size="sm" />
        <EnginePill engine={account.engine} />
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {account.has_cost ? 'cost shown' : 'no cost shown'}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-3 text-xs"
          onClick={() => { onEdit(account); }}
          aria-label={`Edit ${account.name}`}
        >
          Edit
        </Button>
      </div>
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 px-4 pb-4 pt-1">
        <span className={ROW_LABEL}>Signed in</span>
        <span className="min-w-0">
        {status !== null ? (
        // Text color, not a border: unlayered `* { border-color }` in
        // styles.css overrides Tailwind border-color utilities app-wide.
        <button
          type="button"
          onClick={recheck}
          aria-label={`Re-check account identity for ${account.name}`}
          className={cn(
            "text-xs font-medium flex items-center gap-1 text-left",
            "hover:underline focus:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded",
            status === "verified"
              ? "text-emerald-500"
              : status === "error"
                ? "text-muted-foreground"
                : "text-red-500",
          )}
          title={
            (status === "verified"
              ? `This config dir is signed in as the expected account (${expected}).`
              : status === "error"
                ? "Could not read this config dir's signed-in account. This is not the same as being signed out."
                : `Expected ${expected}.`) + " Click to re-check."
          }
        >
          {status === "verified" && (
            <>
              <ShieldCheck className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
              {`Verified: ${detected}`}
            </>
          )}
          {status === "error" && (
            <>
              <ShieldQuestion className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
              Couldn&apos;t verify
            </>
          )}
          {status === "signed-out" && (
            <>
              <ShieldAlert className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
              Not signed in
            </>
          )}
          {status === "mismatch" && (
            <>
              <ShieldAlert className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
              {`Signed in as ${detected}`}
            </>
          )}
        </button>
      ) : (
          <span className="text-xs text-muted-foreground">Not checked</span>
        )}
        </span>
        {isClaude && (
          <>
            <span className={ROW_LABEL}>Sign-in ends</span>
            <span className="flex min-w-0 flex-col items-start gap-1.5">
        {expiry ? (
        <span
          data-testid="account-login-expiry"
          className={cn(
            "text-xs font-medium",
            expiry.level === "ok" ? "text-muted-foreground" : loginExpiryColor(expiry.level),
          )}
          title="When the stored claude.ai sign-in ends, per `claude auth status`. Re-authenticate to extend it."
        >
          {expiry.level === "expired"
            ? `Ended ${formatLoginExpiryDate(expiry.expiresAt)}`
            : `${formatLoginExpiryDate(expiry.expiresAt)} (${expiry.relative})`}
        </span>
      ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
              <AccountAuthButtons
                configDir={account.config_dir}
                signedIn={status !== 'signed-out'}
                signInLabel={status === 'signed-out' || expiry?.level === 'expired' ? 'Sign in' : 'Re-authenticate'}
                onSignIn={() => { setSignInOpen(true); }}
                onSignedOut={recheckSignIn}
              />
            </span>
          </>
        )}
        <span className={ROW_LABEL}>Config folder</span>
        <code className="min-w-0 break-all text-xs text-foreground/90">{account.config_dir}</code>
        <span className={ROW_LABEL}>Folders</span>
        <span data-testid="account-card-folders" className="flex min-w-0 flex-wrap items-center gap-1.5">
          {folders.map((folder) => (
            <code key={folder} className="rounded bg-background px-1.5 py-0.5 text-xs">{folder}</code>
          ))}
          <button
            type="button"
            onClick={() => { onEdit(account); }}
            className="text-xs text-primary hover:underline"
          >
            {folders.length === 0 ? 'Add a folder' : 'Change'}
          </button>
        </span>
        <span className={ROW_LABEL}>New sessions</span>
        <span data-testid="account-card-defaults" className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs">
          <span>{summary.length > 0 ? summary.join(' · ') : 'CLI defaults'}</span>
          {isClaude && (
            <span className={cn('inline-flex items-center gap-1', defaults.remoteControl ? 'text-emerald-400' : 'text-red-500')}>
              · <MonitorSmartphone aria-hidden="true" className="h-3.5 w-3.5 text-emerald-400" />
              {defaults.remoteControl ? 'Remote on' : 'Remote off'}
            </span>
          )}
        </span>
      </div>
      {isClaude && (
        <ClaudeSignInModal
          open={signInOpen}
          onClose={() => { setSignInOpen(false); }}
          configDir={account.config_dir}
          accountName={account.name}
          onAuthenticated={() => {
            recheckSignIn();
            announceAccountSignedIn(account.config_dir);
          }}
        />
      )}
    </section>
  );
};

export const AccountSettings: React.FC = () => {
  const { track } = useSaveStatus();
  const { refresh: refreshAccountsContext } = useAccounts();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [pathRules, setPathRules] = useState<PathRule[]>([]);
  const [overrides, setOverrides] = useState<{project_path: string; account_id: number; account_name: string}[]>([]);

  const [testPath, setTestPath] = useState("");
  const [testResult, setTestResult] = useState<{
    account: { name: string; subscription_label: string; config_dir: string; color?: string | null };
    match_type: string;
    match_detail: string;
  } | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState<{ kind: 'info' | 'success' | 'error'; message: string } | null>(null);

  const [dialogMode, setDialogMode] = useState<'add' | 'edit' | null>(null);
  const [dialogAccount, setDialogAccount] = useState<Account | undefined>(undefined);

  const loadData = useCallback(async () => {
    try {
      const [accts, rules] = await Promise.all([
        api.listAccounts(),
        api.listPathRules(),
      ]);
      setAccounts(accts);
      setPathRules(rules);
      logAndForget('account-settings:refresh-accounts-context', refreshAccountsContext());
    } catch (error) {
      console.error("Failed to load account data:", error);
    }
  }, [refreshAccountsContext]);

  useEffect(() => {
    logAndForget('account-settings:load-data', loadData());
    api.listProjectOverrides().then(setOverrides).catch(console.error);
  }, [loadData]);

  const handleTestResolution = async () => {
    if (!testPath.trim()) return;
    setTestError(null);
    setTestResult(null);
    try {
      const result = await api.explainAccountResolution(testPath.trim());
      if (result) {
        setTestResult({
          account: {
            name: result.account.name,
            subscription_label: result.account.subscription_label,
            config_dir: result.account.config_dir,
            color: result.account.color,
          },
          match_type: result.match_type,
          match_detail: result.match_detail,
        });
      } else {
        setTestError("No account would be resolved for this path");
      }
    } catch (err) {
      setTestError(String(err));
    }
  };

  const handleScan = async () => {
    setScanStatus(null);
    try {
      const created = await api.scanForNewAccounts();
      if (created.length === 0) {
        setScanStatus({ kind: 'info', message: 'No new config directories found.' });
      } else {
        const names = created.map((a) => a.name).join(', ');
        setScanStatus({
          kind: 'success',
          message: `Added ${created.length} account${created.length === 1 ? '' : 's'}: ${names}`,
        });
        await loadData();
      }
    } catch (err) {
      console.error('scanForNewAccounts failed:', err);
      setScanStatus({ kind: 'error', message: 'Scan failed. See console for details.' });
    }
  };

  const openAdd = () => {
    setDialogAccount(undefined);
    setDialogMode('add');
  };

  const openEdit = (account: Account) => {
    setDialogAccount(account);
    setDialogMode('edit');
  };

  const closeDialog = () => {
    setDialogMode(null);
    setDialogAccount(undefined);
  };

  const handleDialogSave = async (payload: AccountDialogSavePayload) => {
    const editing = dialogMode === 'edit' && dialogAccount ? dialogAccount : null;
    const fields = {
      name: payload.name,
      configDir: payload.configDir,
      subscriptionLabel: payload.subscriptionLabel,
      hasCost: payload.hasCost,
      color: payload.color,
      icon: payload.icon,
      expectedEmail: payload.expectedEmail,
    };
    const write = async (): Promise<void> => {
      const accountId = editing
        ? (await api.updateAccount(editing.id, { ...fields, sessionDefaults: payload.sessionDefaults ?? null }), editing.id)
        : (await api.createAccount({ ...fields, engine: payload.engine, sessionDefaults: payload.sessionDefaults })).id;
      const existing = pathRules.filter((r) => r.account_id === accountId);
      const wanted = new Set(payload.folders);
      for (const rule of existing) {
        if (!wanted.has(rule.path_prefix)) await api.removePathRule(rule.id);
      }
      const have = new Set(existing.map((r) => r.path_prefix));
      for (const folder of payload.folders) {
        if (!have.has(folder)) await api.addPathRule(accountId, folder);
      }
    };
    if (!(await track(write()))) return;
    closeDialog();
    await loadData();
  };

  const handleDelete = async (id: number) => {
    if (!(await track(api.deleteAccount(id)))) return;
    closeDialog();
    await loadData();
  };

  const foldersOf = (accountId: number): string[] =>
    pathRules.filter((r) => r.account_id === accountId).map((r) => r.path_prefix);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-xl space-y-1">
          <h3 className="text-sm font-semibold">Accounts</h3>
          <p className="text-xs text-muted-foreground">
            An account is one sign-in with its own config directory. A project uses the account whose folders contain it.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={fireAndLog('account-settings:click', handleScan)}
          >
            Scan for accounts
          </Button>
          <Button size="sm" className="h-8 text-xs" onClick={openAdd}>
            <Plus className="w-3 h-3 mr-1" />
            Add account
          </Button>
        </div>
      </div>

      {scanStatus && (
        <p
          className={cn(
            'text-xs',
            scanStatus.kind === 'success' && 'text-emerald-600 dark:text-emerald-400',
            scanStatus.kind === 'error' && 'text-destructive',
            scanStatus.kind === 'info' && 'text-muted-foreground',
          )}
        >
          {scanStatus.message}
        </p>
      )}

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(22rem,1fr))]">
        {accounts.map((account) => (
          <AccountCard key={account.id} account={account} folders={foldersOf(account.id)} onEdit={openEdit} />
        ))}
      </div>

      {dialogMode !== null && (
        <AccountDialog
          mode={dialogMode}
          account={dialogMode === 'edit' ? dialogAccount : undefined}
          folders={dialogMode === 'edit' && dialogAccount ? foldersOf(dialogAccount.id) : []}
          open={true}
          onClose={closeDialog}
          onSave={fireAndLog('account-settings:account-save', handleDialogSave)}
          onDelete={dialogAccount ? fireAndLog('account-settings:account-delete', () => handleDelete(dialogAccount.id)) : undefined}
        />
      )}

      <section className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">Which account does a folder use?</h3>
          <p className="text-xs text-muted-foreground">Type a project path to see the account it gets and the reason.</p>
        </div>
        <div className="flex gap-2">
          <Input
            aria-label="Project path"
            value={testPath}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setTestPath(e.target.value); }}
            onKeyDown={fireAndLog('account-settings:key-down', async (e: React.KeyboardEvent) => { if (e.key === "Enter") await handleTestResolution(); })}
            placeholder="/Users/you/Repos/project-name"
            className="font-mono text-sm"
          />
          <Button onClick={fireAndLog('account-settings:click', handleTestResolution)} size="sm" variant="outline">
            Check
          </Button>
        </div>
        {testResult && (
          <div data-testid="folder-check-result" className="flex flex-wrap items-center gap-2 rounded bg-green-500/10 p-3 text-sm">
            <AccountBadge name={testResult.account.name} color={testResult.account.color} />
            <span className="text-xs text-foreground/80">
              {MATCH_REASON[testResult.match_type] ?? testResult.match_type}
              {testResult.match_detail && <> (<code className="text-xs">{testResult.match_detail}</code>)</>}
            </span>
          </div>
        )}
        {testError && (
          <div className="rounded bg-red-500/10 p-3 text-sm text-red-400">
            {testError}
          </div>
        )}

        <div className="space-y-1 pt-2">
          <h4 className="text-xs font-semibold">
            Pinned projects <span className="font-normal text-muted-foreground">· a pinned project ignores its folder and always uses one account</span>
          </h4>
          {overrides.length === 0 ? (
            <p className="text-xs text-muted-foreground">None.</p>
          ) : (
            <div className="space-y-1">
              {overrides.map((override) => (
                <div key={override.project_path} className="flex items-center justify-between gap-3 rounded px-2 py-1.5 text-sm hover:bg-foreground/5">
                  <code className="min-w-0 truncate text-xs">{override.project_path}</code>
                  <AccountBadge name={override.account_name} color={accounts.find(a => a.id === override.account_id)?.color} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
