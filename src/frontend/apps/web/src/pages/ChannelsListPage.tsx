import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, Plus, Radio, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/PageHeader';
import { Cell, ListBar, ListCard, ListEmpty, ListHead, ListRow, ListRows, Primary, RowActions } from '@/components/ListCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { IconTile } from '@/components/IconTile';
import { AudioCollectionFormDialog } from '@/components/audio/AudioCollectionFormDialog';
import { collections, type AudioCollectionV1 } from '@/lib/api';
import { absoluteTime, relativeTime } from '@/lib/utils';

const COLS = 'minmax(0,1fr) 110px 150px 88px';

/** Channel artwork as the row's leading tile; falls back to an icon tile when missing or broken. */
function ChannelCover({ src, name }: { src?: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <IconTile icon={Radio} />;
  return (
    <img
      src={src}
      alt={`${name} cover art`}
      loading="lazy"
      className="size-9 shrink-0 rounded-xl border border-border bg-elevated object-cover"
      onError={() => setBroken(true)}
    />
  );
}

export function ChannelsListPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<AudioCollectionV1[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AudioCollectionV1 | null>(null);
  const [deleting, setDeleting] = useState<AudioCollectionV1 | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await collections.list(0, 200);
      setItems(r.items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load channels');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((c) => c.name.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q));
  }, [items, query]);

  const handleSaved = (saved: AudioCollectionV1) => {
    setItems((prev) => {
      const idx = prev.findIndex((c) => c.id === saved.id);
      if (idx === -1) return [saved, ...prev];
      const next = [...prev];
      next[idx] = saved;
      return next;
    });
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await collections.delete(deleting.id);
      setItems((prev) => prev.filter((x) => x.id !== deleting.id));
      toast.success('Channel deleted');
      setDeleting(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  const openNew = () => { setEditing(null); setDialogOpen(true); };

  return (
    <>
      <PageHeader
        title="Channels"
        description="Each channel is a podcast feed. Recordings posted over MCP or REST land in a channel and publish to its RSS feed."
        actions={
          <Button variant="primary" onClick={openNew}>
            <Plus /> New channel
          </Button>
        }
      />

      <ListCard>
        <ListBar>
          <span>{loading ? 'Loading…' : `${visible.length} ${visible.length === 1 ? 'channel' : 'channels'}`}</span>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search channels"
              aria-label="Search channels"
              className="h-9 pl-9"
            />
          </div>
        </ListBar>

        {!loading && items.length === 0 ? (
          <ListEmpty
            icon={Radio}
            title="No channels yet"
            hint="Create a channel, then post recordings to it from an agent over MCP or REST."
            action={<Button variant="outline" onClick={openNew}>Create your first channel</Button>}
          />
        ) : !loading && visible.length === 0 ? (
          <ListEmpty icon={Search} title="No matching channels" hint="Try a different search." />
        ) : (
          <>
            <ListHead cols={COLS}>
              <span>Channel</span>
              <span>Episodes</span>
              <span>Created</span>
              <span className="text-right">Actions</span>
            </ListHead>
            <ListRows>
              {visible.map((c) => (
                <ListRow key={c.id} cols={COLS} onClick={() => navigate(`/channels/${c.id}`)}>
                  <div className="flex min-w-0 items-center gap-3">
                    <ChannelCover src={c.coverImagePath} name={c.name} />
                    <Primary title={c.name} subtitle={c.description || 'No description'} />
                  </div>
                  <Cell label="Episodes">
                    <span className="font-mono text-xs text-muted-foreground">{c.recordingCount}</span>
                  </Cell>
                  <Cell label="Created">
                    <span className="font-mono text-xs text-muted-foreground" title={absoluteTime(c.createdAt)}>
                      {relativeTime(c.createdAt)}
                    </span>
                  </Cell>
                  <RowActions>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      aria-label={`Edit ${c.name}`}
                      title="Edit"
                      onClick={() => { setEditing(c); setDialogOpen(true); }}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      className="hover:text-danger"
                      aria-label={`Delete ${c.name}`}
                      title="Delete"
                      onClick={() => setDeleting(c)}
                    >
                      <Trash2 />
                    </Button>
                  </RowActions>
                </ListRow>
              ))}
            </ListRows>
          </>
        )}
      </ListCard>

      <AudioCollectionFormDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} onSaved={handleSaved} />

      <ConfirmDialog
        open={!!deleting}
        title="Delete channel"
        description={deleting ? `“${deleting.name}” and its feed will be removed. Recordings in it are unfiled, not deleted.` : undefined}
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
