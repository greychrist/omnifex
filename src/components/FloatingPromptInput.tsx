import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUp,
  Send,
  Maximize2,
  Minimize2,
  Square,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { listPasteToMarkdown } from "@/lib/pasteHtml";
import { TooltipProvider, TooltipSimple } from "@/components/ui/tooltip-modern";
import { FilePicker } from "./FilePicker";
import { SlashCommandPicker } from "./SlashCommandPicker";
import { ImagePreview } from "./ImagePreview";
import { api, type FileEntry, type SlashCommand } from "@/lib/api";

import type { EffortLevel, PermissionMode } from "./ControlBar";
import {
  extractImagePaths,
  handleImagePaste,
  removeImageFromPrompt,
  useFileDropZone,
} from "./ImageAttachments";
import { appendMention } from "@/lib/fileDrop";
import { agentMention } from "@/lib/agentMentions";
import { useSlashCommandAutocomplete } from "@/hooks/useSlashCommandAutocomplete";
import { RECALL_COMMAND_ID, STATUS_COMMAND_ID } from "@/lib/localSlashCommands";
import { RecallDialog } from "./brain/RecallDialog";
import { pingPromptDraftActivity } from "@/lib/promptDraftActivity";
import { CliStatusDialog } from "./CliStatusDialog";
import { useOptionalAccounts } from "@/contexts/AccountsContext";

export type { EffortLevel, PermissionMode };

interface FloatingPromptInputProps {
  onSend: (prompt: string, model: string, images?: string[]) => void;
  isLoading?: boolean;
  disabled?: boolean;
  defaultModel?: string;
  projectPath?: string;
  className?: string;
  onCancel?: () => void;
  extraMenuItems?: React.ReactNode;
  outputStyleToggle?: React.ReactNode;
  configDir?: string;
  tabId?: string;
  supportedCommands?: import("@/lib/api").SessionSlashCommand[];
  /** Only the tab on screen takes a dropped file. */
  isActive?: boolean;
}

export interface FloatingPromptInputRef {
  addImage: (imagePath: string) => void;
}

const GROW_FLOOR_PX = 72;
const GROW_CEILING_PX = 240;

/**
 * An EMPTY composer is the floor, unmeasured: measuring reads the wrapped
 * placeholder, and the bar shrinks on the first keystroke.
 */
function measureGrowFloor(el: HTMLTextAreaElement | null, value: string): number {
  if (!el || value.length === 0) return GROW_FLOOR_PX;
  // Free height first: stretched, scrollHeight never lets the box shrink.
  el.style.height = 'auto';
  // min-height is border-box; without the border the caret scrolls under.
  const needed = el.scrollHeight + (el.offsetHeight - el.clientHeight);
  el.style.height = '';
  return Math.min(Math.max(needed, GROW_FLOOR_PX), GROW_CEILING_PX);
}

const FloatingPromptInputInner = (
  {
    onSend,
    isLoading = false,
    disabled = false,
    defaultModel = "sonnet",
    projectPath,
    className,
    onCancel,
    extraMenuItems,
    outputStyleToggle,
    configDir,
    tabId,
    supportedCommands,
    isActive = true,
  }: FloatingPromptInputProps,
  ref: React.Ref<FloatingPromptInputRef>,
) => {
  const [prompt, setPrompt] = useState("");
  const [selectedModel, setSelectedModel] = useState<string>(defaultModel);

  useEffect(() => {
    setSelectedModel(defaultModel);
  }, [defaultModel]);

  const [isExpanded, setIsExpanded] = useState(false);
  const [showFilePicker, setShowFilePicker] = useState(false);
  const [filePickerQuery, setFilePickerQuery] = useState("");
  const [cursorPosition, setCursorPosition] = useState(0);
  const [embeddedImages, setEmbeddedImages] = useState<string[]>([]);
  const [pastedImages, setPastedImages] = useState<string[]>([]);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const expandedTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [textareaHeight, setTextareaHeight] = useState<number>(GROW_FLOOR_PX);
  const isIMEComposingRef = useRef(false);

  // Account comes from configDir: a second source of identity can disagree.
  // Optional: the input must work outside AccountsProvider.
  const accountsCtx = useOptionalAccounts();
  const accounts = accountsCtx?.accounts;
  const brainAccountId = useMemo(
    () => (configDir ? accounts?.find((a) => a.config_dir === configDir)?.id ?? null : null),
    [accounts, configDir],
  );
  const [hasBrainVault, setHasBrainVault] = useState(false);
  const [recallOpen, setRecallOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  useEffect(() => {
    if (brainAccountId === null) {
      setHasBrainVault(false);
      return;
    }
    let cancelled = false;
    void api
      .brainStatus(brainAccountId)
      .then((status) => {
        if (!cancelled) setHasBrainVault(status.configured);
      })
      // The Brain is auxiliary: a failed probe must never break the input.
      .catch(() => { if (!cancelled) setHasBrainVault(false); });
    return () => { cancelled = true; };
  }, [brainAccountId]);

  const handleLocalCommand = useCallback((commandId: string) => {
    if (commandId === RECALL_COMMAND_ID) setRecallOpen(true);
    if (commandId === STATUS_COMMAND_ID) setStatusOpen(true);
  }, []);

  const insertRecalledNotes = useCallback((text: string) => {
    if (!text) return;
    setPrompt((prev) => {
      const at = Math.min(cursorPosition, prev.length);
      return `${prev.slice(0, at)}${text}${prev.slice(at)}`;
    });
  }, [cursorPosition]);

  const slash = useSlashCommandAutocomplete({ onLocalCommand: handleLocalCommand });

  const handleImageDropped = React.useCallback((dataUrl: string) => {
    setPastedImages(prev => [...prev, dataUrl]);
  }, []);
  const handleFileDropped = React.useCallback((path: string) => {
    setPrompt(prev => appendMention(prev, path));
  }, []);
  const { dragActive } = useFileDropZone({ enabled: isActive, onImage: handleImageDropped, onMention: handleFileDropped });

  React.useImperativeHandle(
    ref,
    () => ({
      addImage: (imagePath: string) => {
        setPrompt(currentPrompt => {
          const existingPaths = extractImagePaths(currentPrompt, projectPath);
          if (existingPaths.includes(imagePath)) {
            return currentPrompt;
          }

          const mention = imagePath.includes(' ') ? `@"${imagePath}"` : `@${imagePath}`;
          const newPrompt = currentPrompt + (currentPrompt.endsWith(' ') || currentPrompt === '' ? '' : ' ') + mention + ' ';

          setTimeout(() => {
            const target = isExpanded ? expandedTextareaRef.current : textareaRef.current;
            target?.focus();
            target?.setSelectionRange(newPrompt.length, newPrompt.length);
          }, 0);

          return newPrompt;
        });
      }
    }),
    [isExpanded, projectPath]
  );

  useEffect(() => {
    setEmbeddedImages(extractImagePaths(prompt, projectPath));
  }, [prompt, projectPath]);

  // Layout effect, so no frame shows the old height under the new text.
  useLayoutEffect(() => {
    if (!isExpanded) setTextareaHeight(measureGrowFloor(textareaRef.current, prompt));
  }, [prompt, isExpanded]);

  useEffect(() => {
    if (isExpanded && expandedTextareaRef.current) {
      expandedTextareaRef.current.focus();
    } else if (!isExpanded && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isExpanded]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    const newCursorPosition = e.target.selectionStart || 0;
    if (tabId && newValue.length > 0) pingPromptDraftActivity(tabId);

    slash.handleTextChangeForSlash(newValue, newCursorPosition, prompt);

    if (projectPath?.trim() && newValue.length > prompt.length && newValue[newCursorPosition - 1] === '@') {
      console.log('[FloatingPromptInput] @ detected, projectPath:', projectPath);
      setShowFilePicker(true);
      setFilePickerQuery("");
      setCursorPosition(newCursorPosition);
    }

    if (showFilePicker && newCursorPosition >= cursorPosition) {
      let atPosition = -1;
      for (let i = newCursorPosition - 1; i >= 0; i--) {
        if (newValue[i] === '@') {
          atPosition = i;
          break;
        }
        if (newValue[i] === ' ' || newValue[i] === '\n') {
          break;
        }
      }

      if (atPosition !== -1) {
        const query = newValue.substring(atPosition + 1, newCursorPosition);
        setFilePickerQuery(query);
      } else {
        setShowFilePicker(false);
        setFilePickerQuery("");
      }
    }

    setPrompt(newValue);
    setCursorPosition(newCursorPosition);
  };

  const insertMention = (mention: string) => {
    if (textareaRef.current) {
      let atPosition = -1;
      for (let i = cursorPosition - 1; i >= 0; i--) {
        if (prompt[i] === '@') {
          atPosition = i;
          break;
        }
        if (prompt[i] === ' ' || prompt[i] === '\n') {
          break;
        }
      }

      if (atPosition === -1) {
        console.error('[FloatingPromptInput] @ position not found');
        return;
      }

      const textarea = textareaRef.current;
      const beforeAt = prompt.substring(0, atPosition);
      const afterCursor = prompt.substring(cursorPosition);
      const newPrompt = `${beforeAt}${mention} ${afterCursor}`;
      setPrompt(newPrompt);
      setShowFilePicker(false);
      setFilePickerQuery("");

      setTimeout(() => {
        textarea.focus();
        const newCursorPos = beforeAt.length + mention.length + 1;
        textarea.setSelectionRange(newCursorPos, newCursorPos);
      }, 0);
    }
  };

  const handleFileSelect = (entry: FileEntry) => {
    const relativePath = entry.path.startsWith(projectPath || '')
      ? entry.path.slice((projectPath || '').length + 1)
      : entry.path;
    insertMention(`@${relativePath}`);
  };

  const handleFilePickerClose = () => {
    setShowFilePicker(false);
    setFilePickerQuery("");
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);
  };

  const handleCompositionStart = () => {
    isIMEComposingRef.current = true;
  };

  const handleCompositionEnd = () => {
    setTimeout(() => {
      isIMEComposingRef.current = false;
    }, 0);
  };

  const isIMEInteraction = (event?: React.KeyboardEvent) => {
    if (isIMEComposingRef.current) return true;
    if (!event) return false;
    const nativeEvent = event.nativeEvent;
    if (nativeEvent.isComposing) return true;
    const key = nativeEvent.key;
    if (key === 'Process' || key === 'Unidentified') return true;
    const keyboardEvent = nativeEvent;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- intentional IME composition detection; keyCode 229 is the only reliable signal across browsers.
    const keyCode = keyboardEvent.keyCode ?? (keyboardEvent as unknown as { which?: number }).which;
    if (keyCode === 229) return true;
    return false;
  };

  const handleSend = () => {
    if (isIMEInteraction()) return;

    if ((prompt.trim() || pastedImages.length > 0) && !disabled) {
      const finalPrompt = prompt.trim();
      onSend(finalPrompt, selectedModel, pastedImages.length > 0 ? pastedImages : undefined);
      setPrompt("");
      setEmbeddedImages([]);
      setPastedImages([]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (showFilePicker && e.key === 'Escape') {
      e.preventDefault();
      setShowFilePicker(false);
      setFilePickerQuery("");
      return;
    }

    if (slash.showSlashCommandPicker && e.key === 'Escape') {
      e.preventDefault();
      const textarea = isExpanded ? expandedTextareaRef.current : textareaRef.current;
      slash.handleSlashCommandPickerClose(textarea);
      return;
    }

    if (e.key === 'e' && (e.ctrlKey || e.metaKey) && e.shiftKey) {
      e.preventDefault();
      setIsExpanded(true);
      return;
    }

    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !showFilePicker && !slash.showSlashCommandPicker) {
      if (isIMEInteraction(e)) return;
      e.preventDefault();
      handleSend();
      return;
    }

    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !isExpanded &&
      !showFilePicker &&
      !slash.showSlashCommandPicker
    ) {
      if (isIMEInteraction(e)) return;
      e.preventDefault();
      handleSend();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    handleImagePaste(e, (dataUrl) => {
      setPastedImages(prev => [...prev, dataUrl]);
    });
    if (e.isDefaultPrevented()) return;

    const list = listPasteToMarkdown(e.clipboardData?.getData('text/html') ?? '');
    if (list === null) return;
    e.preventDefault();
    const textarea = e.currentTarget as HTMLTextAreaElement;
    const start = textarea.selectionStart ?? prompt.length;
    const end = textarea.selectionEnd ?? start;
    // A list pasted before existing text would swallow it into its last item.
    const after = prompt.slice(end);
    const markdown = after && !after.startsWith('\n') ? `${list}\n` : list;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- no standard API puts a programmatic insert on a textarea's native undo stack; execCommand('insertText') is the only one, and setPrompt below is the fallback.
    if (typeof document.execCommand === 'function' && document.execCommand('insertText', false, markdown)) return;
    const caret = start + markdown.length;
    setPrompt(prompt.slice(0, start) + markdown + after);
    setCursorPosition(caret);
    setTimeout(() => textarea.setSelectionRange(caret, caret), 0);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleRemoveImage = (index: number) => {
    const newPrompt = removeImageFromPrompt(prompt, embeddedImages, index, projectPath);
    setPrompt(newPrompt);
  };

  const activeTextarea = () => isExpanded ? expandedTextareaRef.current : textareaRef.current;

  return (
    <TooltipProvider>
    <>
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm"
            onClick={() => { setIsExpanded(false); }}
          >
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="bg-background border border-border rounded-lg shadow-lg w-full max-w-2xl p-4 space-y-4"
              onClick={(e) => { e.stopPropagation(); }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Compose your prompt</h3>
                <TooltipSimple content="Minimize" side="bottom">
                  <motion.div
                    whileTap={{ scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => { setIsExpanded(false); }}
                      className="h-8 w-8"
                    >
                      <Minimize2 className="h-4 w-4" />
                    </Button>
                  </motion.div>
                </TooltipSimple>
              </div>

              {embeddedImages.length > 0 && (
                <ImagePreview
                  images={embeddedImages}
                  onRemove={handleRemoveImage}
                  className="border-t border-border pt-2"
                />
              )}

              <Textarea
                ref={expandedTextareaRef}
                value={prompt}
                onChange={handleTextChange}
                onCompositionStart={handleCompositionStart}
                onCompositionEnd={handleCompositionEnd}
                onPaste={handlePaste}
                placeholder="Type your message..."
                className="min-h-[200px] resize-none"
                disabled={disabled}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              />

              <div className="flex items-center justify-end">
                <TooltipSimple content="Send message" side="top">
                  <motion.div
                    whileTap={{ scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                  >
                    <Button
                      onClick={handleSend}
                      disabled={!prompt.trim() || disabled}
                      size="default"
                      className="min-w-[60px]"
                    >
                      {isLoading ? (
                        <div className="rotating-symbol text-primary-foreground" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </motion.div>
                </TooltipSimple>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={cn(
          "modern-format bg-background border-t border-border/50",
          dragActive && "ring-2 ring-primary ring-offset-2",
          className
        )}
        style={{ paddingBottom: 'calc(var(--omnifex-keyboard-inset, 0px) + env(safe-area-inset-bottom, 0px))' }}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <div className="container mx-auto">
          {embeddedImages.length > 0 && (
            <ImagePreview
              images={embeddedImages}
              onRemove={handleRemoveImage}
              className="border-b border-border"
            />
          )}
          {pastedImages.length > 0 && (
            <ImagePreview
              images={pastedImages}
              onRemove={(index) => { setPastedImages(prev => prev.filter((_, i) => i !== index)); }}
              className="border-b border-border"
            />
          )}

          <div className="p-3">
            <div className="flex items-stretch gap-2">
              {outputStyleToggle && (
                <div className="flex flex-col items-stretch gap-1.5 shrink-0 self-start w-40">
                  {outputStyleToggle}
                </div>
              )}

              <div className="flex-1 relative">
                <Textarea
                  ref={textareaRef}
                  value={prompt}
                  onChange={handleTextChange}
                  onKeyDown={handleKeyDown}
                  onCompositionStart={handleCompositionStart}
                  onCompositionEnd={handleCompositionEnd}
                  onPaste={handlePaste}
                  placeholder={
                    dragActive
                      ? "Drop images here..."
                      : "Message Claude (@ for files, / for commands)..."
                  }
                  disabled={disabled}
                  className={cn(
                    "resize-none pr-20 pl-3 py-2.5 transition-colors duration-150 h-full",
                    "rounded-2xl bg-background pl-4 py-3 shadow-sm focus-visible:ring-1",
                    dragActive && "border-primary",
                    textareaHeight >= GROW_CEILING_PX && "overflow-y-auto scrollbar-thin"
                  )}
                  style={{
                    minHeight: `${textareaHeight}px`,
                    overflowY: textareaHeight >= GROW_CEILING_PX ? 'auto' : 'hidden'
                  }}
                />

                <div className="absolute right-1.5 bottom-1.5 flex items-center gap-0.5">
                  <TooltipSimple content="Expand (Ctrl+Shift+E)" side="top">
                    <motion.div
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.15 }}
                    >
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => { setIsExpanded(true); }}
                        disabled={disabled}
                        className="h-8 w-8 hover:bg-accent/50 transition-colors"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </Button>
                    </motion.div>
                  </TooltipSimple>

                  <TooltipSimple content={isLoading ? "Stop generation" : "Send message (Enter)"} side="top">
                    <motion.div
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.15 }}
                    >
                      <Button
                        onClick={isLoading ? onCancel : handleSend}
                        disabled={isLoading ? false : (!prompt.trim() || disabled)}
                        variant="default"
                        size="icon"
                        className={cn(
                          "h-8 w-8 transition-all",
                          "rounded-full",
                          prompt.trim() && !isLoading && "shadow-sm"
                        )}
                      >
                        {isLoading ? (
                          <Square className="h-3.5 w-3.5 fill-current" />
                        ) : (
                          <ArrowUp className="h-4 w-4" />
                        )}
                      </Button>
                    </motion.div>
                  </TooltipSimple>
                </div>

                <AnimatePresence>
                  {showFilePicker && projectPath?.trim() && (
                    <FilePicker
                      basePath={projectPath.trim()}
                      tabId={tabId}
                      onSelect={handleFileSelect}
                      onSelectAgent={(agent) => { insertMention(agentMention(agent)); }}
                      onClose={handleFilePickerClose}
                      initialQuery={filePickerQuery}
                    />
                  )}
                </AnimatePresence>

                {brainAccountId !== null && (
                  <RecallDialog
                    open={recallOpen}
                    accountId={brainAccountId}
                    onOpenChange={setRecallOpen}
                    onInsert={insertRecalledNotes}
                  />
                )}

                {tabId && (
                  <CliStatusDialog open={statusOpen} tabId={tabId} onOpenChange={setStatusOpen} />
                )}

                <AnimatePresence>
                  {slash.showSlashCommandPicker && (
                    <SlashCommandPicker
                      projectPath={projectPath}
                      tabId={tabId}
                      prefetchedCommands={supportedCommands}
                      onSelect={(cmd: SlashCommand) =>
                        { slash.handleSlashCommandSelect(cmd, prompt, cursorPosition, setPrompt, activeTextarea()); }
                      }
                      onClose={() => { slash.handleSlashCommandPickerClose(activeTextarea()); }}
                      initialQuery={slash.slashCommandQuery}
                      configDir={configDir}
                      hasBrainVault={hasBrainVault}
                    />
                  )}
                </AnimatePresence>
              </div>

              {/* Three per row: in two columns this stack set the bar's height. */}
              {extraMenuItems && (
                <div className="grid grid-cols-3 gap-0.5 shrink-0 self-start">
                  {extraMenuItems}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
    </TooltipProvider>
  );
};

export const FloatingPromptInput = React.forwardRef<
  FloatingPromptInputRef,
  FloatingPromptInputProps
>(FloatingPromptInputInner);

FloatingPromptInput.displayName = 'FloatingPromptInput';
