import { useState } from "react";
import { api } from "@/lib/api";
import {
  withoutWithdrawnPermission,
  type PermissionRequestPayload,
  type PermissionSuggestion,
} from "@/lib/types/permissionRequest";

interface UsePermissionsReturn {
  pendingPermission: PermissionRequestPayload | null;
  setPendingPermission: React.Dispatch<
    React.SetStateAction<PermissionRequestPayload | null>
  >;
  waitingForPermission: boolean;
  handlePermissionAllow: (
    tabId: string,
    selectedSuggestions: PermissionSuggestion[],
  ) => void;
  handlePermissionDeny: (tabId: string) => void;
  /** The CLI surfaces the rewritten input as the tool's output (`AskUserQuestionOutput.answers`). */
  handlePermissionAllowWithInput: (
    tabId: string,
    updatedInput: Record<string, unknown>,
  ) => void;
}

export function usePermissions(): UsePermissionsReturn {
  const [pendingPermission, setPendingPermission] =
    useState<PermissionRequestPayload | null>(null);

  // The daemon pushes the next queued card before it acknowledges this answer,
  // so only the answered card may be cleared.
  const answer = (
    tabId: string,
    behavior: "allow" | "deny",
    updatedInput?: Record<string, unknown>,
    updatedPermissions?: PermissionSuggestion[],
  ) => {
    if (!pendingPermission) return;
    const { requestId } = pendingPermission;
    const clear = () =>
      setPendingPermission((current) => withoutWithdrawnPermission(current, requestId));
    api
      .respondPermission(tabId, requestId, behavior, updatedInput, updatedPermissions)
      .then(clear, (err: unknown) => {
        console.error(err);
        if ((err as { code?: unknown } | null)?.code === "PERMISSION_NOT_PENDING") clear();
      });
  };

  return {
    pendingPermission,
    setPendingPermission,
    waitingForPermission: pendingPermission !== null,
    handlePermissionAllow: (tabId, selectedSuggestions) =>
      answer(tabId, "allow", undefined, selectedSuggestions.length > 0 ? selectedSuggestions : undefined),
    handlePermissionDeny: (tabId) => answer(tabId, "deny"),
    handlePermissionAllowWithInput: (tabId, updatedInput) =>
      answer(tabId, "allow", updatedInput),
  };
}
