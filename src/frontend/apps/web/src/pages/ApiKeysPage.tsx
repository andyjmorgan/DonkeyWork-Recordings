import { useEffect, useState } from 'react';
import { Check, Copy, KeySquare, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageHeader } from '@/components/PageHeader';
import { Cell, ListBar, ListCard, ListEmpty, ListHead, ListRow, ListRows, Primary, RowActions } from '@/components/ListCard';
import { IconTile } from '@/components/IconTile';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Callout } from '@/components/Callout';
import { FormField, FormSection } from '@/components/FormField';
import { apiKeys, type ApiKeyItemV1, type ApiKeyScope, type CreateApiKeyResponseV1 } from '@/lib/api';
import { absoluteTime, relativeTime } from '@/lib/utils';

const SCOPE_LABELS: Record<ApiKeyScope, string> = {
  RestAndMcp: 'REST + MCP',
  McpOnly: 'MCP only',
  RestOnly: 'REST only',
};

const COLS = 'minmax(0,1.4fr) 120px minmax(0,1fr) 130px 56px';

/** Copy-to-clipboard with a brief "copied" state. */
function useCopy(message: string) {
  const [copied, setCopied] = useState(false);
  const copy = (value: string) => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success(message);
    setTimeout(() => setCopied(false), 2000);
  };
  return [copied, copy] as const;
}

export function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKeyItemV1[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [revoking, setRevoking] = useState<ApiKeyItemV1 | null>(null);
  const [busy, setBusy] = useState(false);
  const mcpUrl = `${window.location.origin}/mcp`;
  const [mcpCopied, copyMcp] = useCopy('MCP server URL copied');

  const refresh = () => {
    apiKeys.list().then(setKeys).catch(() => setLoadError(true));
  };

  useEffect(refresh, []);

  const confirmRevoke = async () => {
    if (!revoking) return;
    setBusy(true);
    try {
      await apiKeys.delete(revoking.id);
      toast.success('API key revoked');
      setRevoking(null);
      refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Revoke failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="API keys"
        description="Agents and scripts authenticate as you with an X-Api-Key header. A key's secret is shown once, when you create it."
        actions={
          <Button variant="primary" onClick={() => setShowCreate(true)}>
            <Plus /> New key
          </Button>
        }
      />

      <ListCard>
        <ListBar>
          <span>
            {keys === null ? (loadError ? 'Could not load keys' : 'Loading…') : `${keys.length} ${keys.length === 1 ? 'key' : 'keys'}`}
          </span>
        </ListBar>
        {loadError ? (
          <div className="p-5">
            <Callout tone="danger">Failed to load API keys.</Callout>
          </div>
        ) : keys !== null && keys.length === 0 ? (
          <ListEmpty
            icon={KeySquare}
            title="No API keys yet"
            hint="Create a key to connect an MCP client or call the REST API."
            action={<Button variant="outline" onClick={() => setShowCreate(true)}>Create a key</Button>}
          />
        ) : keys !== null ? (
          <>
            <ListHead cols={COLS}>
              <span>Key</span>
              <span>Scope</span>
              <span>Prefix</span>
              <span>Last used</span>
              <span className="text-right">Actions</span>
            </ListHead>
            <ListRows>
              {keys.map((k) => (
                <ListRow key={k.id} cols={COLS}>
                  <div className="flex min-w-0 items-center gap-3">
                    <IconTile icon={KeySquare} tone="info" />
                    <Primary title={k.name} subtitle={k.description || `Created ${relativeTime(k.createdAt)}`} />
                  </div>
                  <Cell label="Scope">
                    <Badge>{SCOPE_LABELS[k.scope]}</Badge>
                  </Cell>
                  <Cell label="Prefix">
                    <span className="block truncate font-mono text-xs text-muted-foreground">{k.maskedKey}</span>
                  </Cell>
                  <Cell label="Last used">
                    <span className="font-mono text-xs text-muted-foreground" title={absoluteTime(k.lastUsedAt)}>
                      {k.lastUsedAt ? relativeTime(k.lastUsedAt) : 'never'}
                    </span>
                  </Cell>
                  <RowActions>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      className="hover:text-danger"
                      onClick={() => setRevoking(k)}
                      aria-label={`Revoke ${k.name}`}
                      title="Revoke"
                    >
                      <Trash2 />
                    </Button>
                  </RowActions>
                </ListRow>
              ))}
            </ListRows>
          </>
        ) : null}
      </ListCard>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <FormSection title="MCP server">
          <p className="text-sm leading-6 text-muted-foreground">
            Add this server to an MCP client (Claude, etc.) to create channels and recordings. Authenticate with an{' '}
            <code className="rounded bg-code px-1 py-0.5 font-mono text-xs text-code-foreground">X-Api-Key: dk_…</code>{' '}
            header using a key with MCP scope.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1 break-all rounded-lg border border-border bg-code px-3 py-2.5 font-mono text-xs text-code-foreground">
              {mcpUrl}
            </div>
            <Button variant="outline" onClick={() => copyMcp(mcpUrl)}>
              {mcpCopied ? <Check /> : <Copy />}
              {mcpCopied ? 'Copied' : 'Copy URL'}
            </Button>
          </div>
        </FormSection>
      </section>

      <CreateKeyDialog open={showCreate} onOpenChange={setShowCreate} onCreated={refresh} />

      <ConfirmDialog
        open={!!revoking}
        title="Revoke API key"
        description={revoking ? `Any client using “${revoking.name}” stops working immediately.` : undefined}
        confirmLabel="Revoke"
        busy={busy}
        onCancel={() => setRevoking(null)}
        onConfirm={confirmRevoke}
      />
    </>
  );
}

function CreateKeyDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [scope, setScope] = useState<ApiKeyScope>('RestAndMcp');
  const [submitting, setSubmitting] = useState(false);
  const [createdKey, setCreatedKey] = useState<CreateApiKeyResponseV1 | null>(null);
  const [copied, copy] = useCopy('API key copied');

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
      setScope('RestAndMcp');
      setCreatedKey(null);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }
    setSubmitting(true);
    try {
      const created = await apiKeys.create({
        name: name.trim(),
        description: description.trim() || undefined,
        scope,
      });
      setCreatedKey(created);
      onCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" onOpenAutoFocus={createdKey ? (e) => e.preventDefault() : undefined}>
        {!createdKey ? (
          <form onSubmit={handleSubmit} className="contents">
            <DialogHeader>
              <DialogTitle>New API key</DialogTitle>
              <DialogDescription>Give the key a memorable name. The secret is shown once after creation.</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <FormField label="Name" htmlFor="apiKeyName" required>
                <Input id="apiKeyName" value={name} onChange={(e) => setName(e.target.value)} placeholder="laptop-cli" autoFocus />
              </FormField>
              <FormField label="Description" htmlFor="apiKeyDesc">
                <Input id="apiKeyDesc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Where this key will be used" />
              </FormField>
              <FormField
                label="Allowed surface"
                htmlFor="apiKeyScope"
                hint="Scope is enforced on every request; a mis-scoped call returns 401."
              >
                <Select value={scope} onValueChange={(v) => setScope(v as ApiKeyScope)}>
                  <SelectTrigger id="apiKeyScope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RestAndMcp">REST + MCP (everything)</SelectItem>
                    <SelectItem value="McpOnly">MCP only (POST /)</SelectItem>
                    <SelectItem value="RestOnly">REST only (/api/*)</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Creating…' : 'Create key'}</Button>
            </DialogFooter>
          </form>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>API key created</DialogTitle>
              <DialogDescription>Copy the secret now. You won't be able to see it again.</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <div className="break-all rounded-lg border border-border bg-code p-3 font-mono text-xs text-code-foreground">
                {createdKey.key}
              </div>
              <Button onClick={() => copy(createdKey.key)} variant="outline" size="sm">
                {copied ? <Check /> : <Copy />}
                {copied ? 'Copied' : 'Copy key'}
              </Button>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="primary" onClick={() => onOpenChange(false)}>Done</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
