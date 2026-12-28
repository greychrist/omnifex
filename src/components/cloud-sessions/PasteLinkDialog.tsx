import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import type { FoundCloudSession } from '@/lib/cloudSessions';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFound: (found: FoundCloudSession) => void;
}

export const PasteLinkDialog: React.FC<Props> = ({ open, onOpenChange, onFound }) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) { setValue(''); setError(null); }
  }, [open]);

  const submit = async () => {
    if (loading || value.trim() === '') return;
    setLoading(true);
    setError(null);
    try {
      onFound(await api.findCloudSession(value));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Paste a cloud session link</DialogTitle>
            <DialogDescription>Copy it from the address bar at claude.ai/code.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cloud-session-link">Link</Label>
            <Input
              id="cloud-session-link"
              autoFocus
              spellCheck={false}
              placeholder="https://claude.ai/code/session_…"
              value={value}
              onChange={(e) => { setValue(e.target.value); setError(null); }}
              className="font-mono text-sm"
            />
            {error && <p role="alert" className="whitespace-pre-line break-words text-xs text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { onOpenChange(false); }}>Cancel</Button>
            <Button type="submit" disabled={loading || value.trim() === ''}>{loading ? 'Looking…' : 'Find'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
