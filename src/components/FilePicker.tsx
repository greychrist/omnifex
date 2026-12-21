import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { BackButton } from "@/components/ui/back-button";
import { api } from "@/lib/api";
import { 
  Bot,
  X, 
  Folder, 
  File, 
  FileCode,
  FileText,
  FileImage,
  Search,
  ChevronRight
} from "lucide-react";
import type { FileEntry, SessionAgentInfo } from "@/lib/api";
import { agentMention, isAgentQuery, matchingAgents } from "@/lib/agentMentions";
import { cn } from "@/lib/utils";
import { logAndForget } from "@/lib/fireAndLog";

const globalDirectoryCache = new Map<string, FileEntry[]>();
const globalSearchCache = new Map<string, FileEntry[]>();

interface FilePickerProps {
  basePath: string;
  /** The tab whose CLI names the agents; without one, only files are listed. */
  tabId?: string;
  onSelect: (entry: FileEntry) => void;
  onSelectAgent?: (agent: SessionAgentInfo) => void;
  onClose: () => void;
  initialQuery?: string;
  className?: string;
}

const getFileIcon = (entry: FileEntry) => {
  if (entry.is_directory) return Folder;
  
  const ext = entry.extension?.toLowerCase();
  if (!ext) return File;
  
  if (['ts', 'tsx', 'js', 'jsx', 'py', 'rs', 'go', 'java', 'cpp', 'c', 'h'].includes(ext)) {
    return FileCode;
  }
  
  if (['md', 'txt', 'json', 'yaml', 'yml', 'toml', 'xml', 'html', 'css'].includes(ext)) {
    return FileText;
  }
  
  if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'ico'].includes(ext)) {
    return FileImage;
  }
  
  return File;
};

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

export const FilePicker: React.FC<FilePickerProps> = ({
  basePath,
  tabId,
  onSelect,
  onSelectAgent,
  onClose,
  initialQuery = "",
  className,
}) => {
  const searchQuery = initialQuery;
  
  const [currentPath, setCurrentPath] = useState(basePath);
  const [entries, setEntries] = useState<FileEntry[]>(() => 
    searchQuery.trim() ? [] : globalDirectoryCache.get(basePath) || []
  );
  const [searchResults, setSearchResults] = useState<FileEntry[]>(() => {
    if (searchQuery.trim()) {
      const cacheKey = `${basePath}:${searchQuery}`;
      return globalSearchCache.get(cacheKey) || [];
    }
    return [];
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pathHistory, setPathHistory] = useState<string[]>([basePath]);
  const [agents, setAgents] = useState<SessionAgentInfo[]>([]);
  /** Null until the arrows or mouse move it; the default row depends on what has loaded. */
  const [movedIndex, setMovedIndex] = useState<number | null>(null);
  const [settledQuery, setSettledQuery] = useState<string | null>(null);
  const [isShowingCached, setIsShowingCached] = useState(() => {
    if (searchQuery.trim()) {
      const cacheKey = `${basePath}:${searchQuery}`;
      return globalSearchCache.has(cacheKey);
    }
    return globalDirectoryCache.has(basePath);
  });
  
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const fileListRef = useRef<HTMLDivElement>(null);
  
  const displayEntries = searchQuery.trim() ? searchResults : entries;
  const agentRows = useMemo(() => matchingAgents(agents, searchQuery), [agents, searchQuery]);
  const rowCount = agentRows.length + displayEntries.length;
  // A plain query keeps Enter on the first file, and on nothing while the search is out: an agent
  // sharing the prefix must not take the keystroke meant for a file.
  const defaultIndex =
    isAgentQuery(searchQuery) ? 0
    : displayEntries.length > 0 || settledQuery !== searchQuery ? agentRows.length
    : 0;
  const selectedIndex = movedIndex ?? defaultIndex;
  const canGoBack = pathHistory.length > 1;
  
  const relativePath = currentPath.startsWith(basePath)
    ? currentPath.slice(basePath.length) || '/'
    : currentPath;

  const loadDirectory = useCallback(async (path: string) => {
    try {
      console.log('[FilePicker] Loading directory:', path);

      if (globalDirectoryCache.has(path)) {
        console.log('[FilePicker] Showing cached contents for:', path);
        setEntries(globalDirectoryCache.get(path) || []);
        setIsShowingCached(true);
        setError(null);
      } else {
        setIsLoading(true);
      }

      const contents = await api.listDirectoryContents(path);
      console.log('[FilePicker] Loaded fresh contents:', contents.length, 'items');

      globalDirectoryCache.set(path, contents);

      setEntries(contents);
      setIsShowingCached(false);
      setError(null);
    } catch (err) {
      console.error('[FilePicker] Failed to load directory:', path, err);
      console.error('[FilePicker] Error details:', err);
      if (!globalDirectoryCache.has(path)) {
        setError(err instanceof Error ? err.message : 'Failed to load directory');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const performSearch = useCallback(async (query: string) => {
    try {
      console.log('[FilePicker] Searching for:', query, 'in:', basePath);

      const cacheKey = `${basePath}:${query}`;

      if (globalSearchCache.has(cacheKey)) {
        console.log('[FilePicker] Showing cached search results for:', query);
        setSearchResults(globalSearchCache.get(cacheKey) || []);
        setIsShowingCached(true);
        setError(null);
      } else {
        setIsLoading(true);
      }

      const results = await api.searchFiles(basePath, query);
      console.log('[FilePicker] Fresh search results:', results.length, 'items');

      globalSearchCache.set(cacheKey, results);

      setSearchResults(results);
      setIsShowingCached(false);
      setError(null);
    } catch (err) {
      console.error('[FilePicker] Search failed:', query, err);
      const cacheKey = `${basePath}:${query}`;
      if (!globalSearchCache.has(cacheKey)) {
        setError(err instanceof Error ? err.message : 'Search failed');
      }
    } finally {
      setSettledQuery(query);
      setIsLoading(false);
    }
  }, [basePath]);

  const navigateToDirectory = useCallback((path: string) => {
    setCurrentPath(path);
    setPathHistory(prev => [...prev, path]);
  }, []);

  const navigateBack = useCallback(() => {
    if (pathHistory.length > 1) {
      const newHistory = [...pathHistory];
      newHistory.pop();
      const previousPath = newHistory[newHistory.length - 1];

      if (previousPath.startsWith(basePath) || previousPath === basePath) {
        setCurrentPath(previousPath);
        setPathHistory(newHistory);
      }
    }
  }, [pathHistory, basePath]);

  useEffect(() => {
    logAndForget('file-picker:load-directory', loadDirectory(currentPath));
  }, [currentPath, loadDirectory]);

  useEffect(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    if (searchQuery.trim()) {
      const cacheKey = `${basePath}:${searchQuery}`;
      
      if (globalSearchCache.has(cacheKey)) {
        console.log('[FilePicker] Immediately showing cached search results for:', searchQuery);
        setSearchResults(globalSearchCache.get(cacheKey) || []);
        setIsShowingCached(true);
        setError(null);
      }
      
      searchDebounceRef.current = setTimeout(() => {
        logAndForget('file-picker:perform-search', performSearch(searchQuery));
      }, 300);
    } else {
      setSearchResults([]);
      setIsShowingCached(false);
    }

    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, [searchQuery, basePath, performSearch]);

  useEffect(() => {
    setMovedIndex(null);
  }, [entries, searchResults, searchQuery]);

  useEffect(() => {
    if (!tabId) return;
    let cancelled = false;
    api.sessionSupportedAgents(tabId)
      .then((list) => { if (!cancelled) setAgents(list ?? []); })
      .catch((err: unknown) => { console.warn('[FilePicker] agents unavailable:', err); });
    return () => { cancelled = true; };
  }, [tabId]);

  useEffect(() => {
    const selectedEntry = displayEntries.at(selectedIndex - agentRows.length);
    const onFile = selectedIndex >= agentRows.length && selectedIndex < rowCount;
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'Escape':
          e.preventDefault();
          onClose();
          break;

        case 'Enter':
          e.preventDefault();
          if (selectedIndex < agentRows.length) onSelectAgent?.(agentRows[selectedIndex]);
          else if (onFile && selectedEntry) onSelect(selectedEntry);
          break;

        case 'ArrowUp':
          e.preventDefault();
          setMovedIndex(Math.max(0, selectedIndex - 1));
          break;

        case 'ArrowDown':
          e.preventDefault();
          setMovedIndex(Math.max(0, Math.min(rowCount - 1, selectedIndex + 1)));
          break;

        case 'ArrowRight':
          e.preventDefault();
          if (onFile && selectedEntry?.is_directory) navigateToDirectory(selectedEntry.path);
          break;

        case 'ArrowLeft':
          e.preventDefault();
          if (canGoBack) {
            navigateBack();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => { window.removeEventListener('keydown', handleKeyDown); };
  }, [displayEntries, agentRows, rowCount, selectedIndex, canGoBack, navigateBack, navigateToDirectory, onClose, onSelect, onSelectAgent]);

  useEffect(() => {
    if (fileListRef.current) {
      const selectedElement = fileListRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedIndex]);

  const handleEntryClick = (entry: FileEntry) => {
    onSelect(entry);
  };
  
  const handleEntryDoubleClick = (entry: FileEntry) => {
    if (entry.is_directory) {
      navigateToDirectory(entry.path);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={cn(
        "absolute bottom-full mb-2 left-0 z-50",
        "w-[500px] h-[400px]",
        "bg-background border border-border rounded-lg shadow-lg",
        "flex flex-col overflow-hidden",
        className
      )}
    >
      <div className="border-b border-border p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BackButton
              label="Up one folder"
              size="md"
              onClick={navigateBack}
              disabled={!canGoBack}
            />
            <span className="text-sm font-mono text-muted-foreground truncate max-w-[300px]">
              {relativePath}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto relative">
        {isLoading && rowCount === 0 && (
          <div className="flex items-center justify-center h-full">
            <span className="text-sm text-muted-foreground">Loading...</span>
          </div>
        )}

        {isShowingCached && isLoading && displayEntries.length > 0 && (
          <div className="absolute top-1 right-2 text-xs text-muted-foreground/50 italic">
            updating...
          </div>
        )}

        {error && rowCount === 0 && (
          <div className="flex items-center justify-center h-full">
            <span className="text-sm text-destructive">{error}</span>
          </div>
        )}

        {!isLoading && !error && rowCount === 0 && (
          <div className="flex flex-col items-center justify-center h-full">
            <Search className="h-8 w-8 text-muted-foreground mb-2" />
            <span className="text-sm text-muted-foreground">
              {searchQuery.trim() ? 'No files found' : 'Empty directory'}
            </span>
          </div>
        )}

        {rowCount > 0 && (
          <div className="p-2 space-y-0.5" ref={fileListRef}>
            {agentRows.map((agent, index) => (
              <button
                key={`agent:${agent.name}`}
                data-index={index}
                onClick={() => { onSelectAgent?.(agent); }}
                onMouseEnter={() => { setMovedIndex(index); }}
                className={cn(
                  "w-full flex items-center gap-2 px-2 py-1.5 rounded-md",
                  "hover:bg-accent transition-colors",
                  "text-left text-sm",
                  index === selectedIndex && "bg-accent"
                )}
                title={agent.description ?? agentMention(agent)}
              >
                <Bot className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                <span className="flex-shrink-0">{agent.name}</span>
                {agent.description && (
                  <span className="flex-1 truncate text-xs text-muted-foreground">{agent.description}</span>
                )}
              </button>
            ))}
            {displayEntries.map((entry, entryIndex) => {
              const index = agentRows.length + entryIndex;
              const Icon = getFileIcon(entry);
              const isSearching = searchQuery.trim() !== '';
              const isSelected = index === selectedIndex;
              
              return (
                <button
                  key={entry.path}
                  data-index={index}
                  onClick={() => { handleEntryClick(entry); }}
                  onDoubleClick={() => { handleEntryDoubleClick(entry); }}
                  onMouseEnter={() => { setMovedIndex(index); }}
                  className={cn(
                    "w-full flex items-center gap-2 px-2 py-1.5 rounded-md",
                    "hover:bg-accent transition-colors",
                    "text-left text-sm",
                    isSelected && "bg-accent"
                  )}
                  title={entry.is_directory ? "Click to select • Double-click to enter" : "Click to select"}
                >
                  <Icon className={cn(
                    "h-4 w-4 flex-shrink-0",
                    entry.is_directory ? "text-blue-500" : "text-muted-foreground"
                  )} />
                  
                  <span className="flex-1 truncate">
                    {entry.name}
                  </span>
                  
                  {!entry.is_directory && entry.size > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {formatFileSize(entry.size)}
                    </span>
                  )}
                  
                  {entry.is_directory && (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                  
                  {isSearching && (
                    <span className="text-xs text-muted-foreground font-mono truncate max-w-[150px]">
                      {entry.path.replace(basePath, '').replace(/^\//, '')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-border p-2">
        <p className="text-xs text-muted-foreground text-center">
          ↑↓ Navigate • Enter Select • → Enter Directory • ← Go Back • Esc Close{agents.length > 0 && ' • agent- lists agents'}
        </p>
      </div>
    </motion.div>
  );
}; 