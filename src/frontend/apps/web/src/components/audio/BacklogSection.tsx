import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, Inbox, MoreVertical, Pencil, Plus, Trash2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ListBar, ListCard, ListEmpty, ListRows } from '@/components/ListCard';
import { StatusPill } from '@/components/StatusPill';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { backlog, type BacklogItemV1 } from '@/lib/api';
import { BacklogItemFormDialog } from '@/components/audio/BacklogItemFormDialog';
import { absoluteTime, cn, relativeTime } from '@/lib/utils';
import { toast } from 'sonner';

interface Props {
  collectionId: string;
  onPendingCountChange?: (count: number) => void;
}

// Pending items FIFO (oldest first — the order the next episode will cover them);
// history newest-first.
function byOldestFirst(a: BacklogItemV1, b: BacklogItemV1): number {
  return Date.parse(a.createdAt) - Date.parse(b.createdAt);
}

export function BacklogSection({ collectionId, onPendingCountChange }: Props) {
  const [items, setItems] = useState<BacklogItemV1[]>([]);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BacklogItemV1 | null>(null);
  const [deleting, setDeleting] = useState<BacklogItemV1 | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const pending = items.filter((i) => i.status === 'Pending').sort(byOldestFirst);
  const history = items
    .filter((i) => i.status !== 'Pending')
    .sort((a, b) => byOldestFirst(b, a));

  useEffect(() => {
    onPendingCountChange?.(pending.length);
  }, [pending.length, onPendingCountChange]);

  const load = async () => {
    setLoading(true);
    try {
      const list = await backlog.list(collectionId, 'all');
      setItems(list.items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load backlog');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [collectionId]);

  const handleSaved = (saved: BacklogItemV1) => {
    setItems((prev) => {
      const exists = prev.some((x) => x.id === saved.id);
      return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved];
    });
  };

  const handleDismiss = async (item: BacklogItemV1) => {
    try {
      const dismissed = await backlog.dismiss(item.id);
      setItems((prev) => prev.map((x) => (x.id === dismissed.id ? dismissed : x)));
      toast.success('Item dismissed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Dismiss failed');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await backlog.delete(deleting.id);
      setItems((prev) => prev.filter((x) => x.id !== deleting.id));
      toast.success('Item deleted');
      setDeleting(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeleteBusy(false);
    }
  };

  const openNew = () => { setEditing(null); setDialogOpen(true); };

  return (
    <div className="space-y-4">
      <ListCard>
        <ListBar>
          <span className="min-w-0">Pending items are worked into the next generated episode, oldest first.</span>
          <Button variant="primary" size="sm" className="shrink-0" onClick={openNew}>
            <Plus />Add item
          </Button>
        </ListBar>

        {loading ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : pending.length === 0 ? (
          <ListEmpty
            icon={Inbox}
            title="No pending backlog items"
            hint="Items added here are picked up by your scheduled episode generator when it writes the next script."
          />
        ) : (
          <ListRows>
            {pending.map((item) => (
              <BacklogRow
                key={item.id}
                item={item}
                onEdit={() => { setEditing(item); setDialogOpen(true); }}
                onDismiss={() => handleDismiss(item)}
                onDelete={() => setDeleting(item)}
              />
            ))}
          </ListRows>
        )}
      </ListCard>

      {history.length > 0 && (
        <ListCard>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            aria-expanded={showHistory}
            className={cn(
              'flex w-full items-center gap-2 px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground',
              showHistory && 'border-b border-border',
            )}
          >
            {showHistory ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
            History
            <span className="rounded-md bg-elevated px-1.5 py-0.5 font-mono text-[11px] normal-case leading-none tracking-normal">
              {history.length}
            </span>
          </button>
          {showHistory && (
            <ListRows>
              {history.map((item) => (
                <BacklogRow key={item.id} item={item} onDelete={() => setDeleting(item)} />
              ))}
            </ListRows>
          )}
        </ListCard>
      )}

      <BacklogItemFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        collectionId={collectionId}
        item={editing}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={!!deleting}
        title="Delete backlog item"
        description={deleting ? `“${deleting.title}” will be removed from this channel's backlog.` : undefined}
        busy={deleteBusy}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function BacklogRow({
  item,
  onEdit,
  onDismiss,
  onDelete,
}: {
  item: BacklogItemV1;
  onEdit?: () => void;
  onDismiss?: () => void;
  onDelete: () => void;
}) {
  const isPending = item.status === 'Pending';

  return (
    <div className="flex items-start justify-between gap-3 p-5">
      <div className={cn('min-w-0 space-y-1.5', !isPending && 'opacity-80')}>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="truncate text-sm font-medium">{item.title}</span>
          {item.status === 'Consumed' && <StatusPill tone="success">Consumed</StatusPill>}
          {item.status === 'Dismissed' && <StatusPill tone="muted">Dismissed</StatusPill>}
        </div>
        {item.content && <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">{item.content}</p>}
        {item.notes && <p className="line-clamp-1 text-xs italic text-muted-foreground">Note: {item.notes}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
          <span title={absoluteTime(item.createdAt)}>Added {relativeTime(item.createdAt)}</span>
          {item.sourceUrl && (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-60 items-center gap-1 truncate underline decoration-accent/60 underline-offset-[3px] hover:text-accent"
            >
              <ExternalLink className="size-3 shrink-0" />
              <span className="truncate">{item.sourceUrl.replace(/^https?:\/\//, '')}</span>
            </a>
          )}
          {item.status === 'Consumed' && (
            <span title={absoluteTime(item.consumedAt)}>
              Used {item.consumedAt ? relativeTime(item.consumedAt) : ''}
              {item.consumedByRecordingName ? ` in “${item.consumedByRecordingName}”` : ''}
            </span>
          )}
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="iconSm" className="shrink-0" aria-label="Backlog item actions">
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onEdit && (
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil />Edit…
            </DropdownMenuItem>
          )}
          {onDismiss && (
            <DropdownMenuItem onSelect={onDismiss}>
              <XCircle />Dismiss
            </DropdownMenuItem>
          )}
          {(onEdit || onDismiss) && <DropdownMenuSeparator />}
          <DropdownMenuItem onSelect={onDelete} className="text-danger [&_svg]:!text-danger">
            <Trash2 />Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
