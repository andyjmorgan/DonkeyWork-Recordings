import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, AudioLines, Copy, Check, MoreVertical, Trash2, FolderInput, Podcast, Pencil, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tabs, TabPanel } from '@/components/Tabs';
import { ListBar, ListCard, ListEmpty, ListRows } from '@/components/ListCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Callout } from '@/components/Callout';
import { AudioCollectionFormDialog } from '@/components/audio/AudioCollectionFormDialog';
import { backlog, collections, recordings, type AudioCollectionV1, type TtsRecordingV1 } from '@/lib/api';
import { AudioPlayer } from '@/components/audio/AudioPlayer';
import { BacklogSection } from '@/components/audio/BacklogSection';
import { MoveRecordingDialog } from '@/components/audio/MoveRecordingDialog';
import { EditRecordingDialog } from '@/components/audio/EditRecordingDialog';
import { useRecordingStatus } from '@/hooks/useRecordingStatus';
import { useAuthStore } from '@/store/auth';
import { cn, withCacheBust } from '@/lib/utils';
import { toast } from 'sonner';

// Newest first: most recently created at the top, oldest at the bottom.
// Falls back to sequenceNumber (assigned max+1 on create, so higher = newer)
// when timestamps tie or are missing.
function byNewestFirst(a: TtsRecordingV1, b: TtsRecordingV1): number {
  const at = Date.parse(a.createdAt);
  const bt = Date.parse(b.createdAt);
  if (Number.isFinite(at) && Number.isFinite(bt) && at !== bt) return bt - at;
  return (b.sequenceNumber ?? 0) - (a.sequenceNumber ?? 0);
}

function CollapsibleDescription({ text }: { text?: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);

  // Detect whether the clamped text is actually truncated so we only show the
  // toggle when there's something hidden. Re-measure when the text changes.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setOverflows(el.scrollHeight > el.clientHeight + 1);
  }, [text]);

  return (
    <div className="space-y-1">
      <p
        ref={ref}
        className={cn('text-sm leading-6 text-muted-foreground', !expanded && 'line-clamp-2')}
      >
        {text || 'No description'}
      </p>
      {(overflows || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-xs font-medium text-muted-foreground underline decoration-accent/60 underline-offset-[3px] hover:text-accent"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}

export function ChannelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [collection, setCollection] = useState<AudioCollectionV1 | null>(null);
  const [items, setItems] = useState<TtsRecordingV1[]>([]);
  const [loading, setLoading] = useState(true);
  const [moving, setMoving] = useState<TtsRecordingV1 | null>(null);
  const [editing, setEditing] = useState<TtsRecordingV1 | null>(null);
  const [copiedFeed, setCopiedFeed] = useState(false);
  const [pendingBacklogCount, setPendingBacklogCount] = useState(0);
  const [deleting, setDeleting] = useState<TtsRecordingV1 | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [editingChannel, setEditingChannel] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'backlog' ? 'backlog' : 'episodes';
  const setTab = (next: 'episodes' | 'backlog') =>
    setSearchParams(next === 'episodes' ? {} : { tab: next }, { replace: true });
  const userId = useAuthStore((s) => s.user?.id);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [coll, list] = await Promise.all([
        collections.get(id),
        collections.listRecordings(id, 0, 500),
      ]);
      setCollection(coll);
      setItems([...list.items].sort(byNewestFirst));
      // Badge count only — a backlog failure must not take down the channel page.
      backlog.list(id, 'Pending', 0, 1)
        .then((r) => setPendingBacklogCount(r.totalCount))
        .catch(() => {});
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load channel');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await recordings.delete(deleting.id);
      setItems((prev) => prev.filter((x) => x.id !== deleting.id));
      toast.success('Recording deleted');
      setDeleting(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleMoved = (moved: TtsRecordingV1) => {
    if (moved.collectionId !== id) {
      setItems((prev) => prev.filter((x) => x.id !== moved.id));
    } else {
      setItems((prev) => prev.map((x) => x.id === moved.id ? moved : x));
    }
  };

  const handleEdited = (updated: TtsRecordingV1) => {
    setItems((prev) => prev.map((x) => x.id === updated.id ? updated : x));
  };

  const copyFeed = () => {
    if (!collection || !userId) return;
    const url = `${window.location.origin}/feeds/${userId}/${collection.id}.xml`;
    navigator.clipboard.writeText(url);
    setCopiedFeed(true);
    toast.success('Channel feed URL copied');
    setTimeout(() => setCopiedFeed(false), 2000);
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!collection) {
    return (
      <ListCard>
        <ListEmpty
          icon={AudioLines}
          title="Channel not found"
          hint="It may have been deleted."
          action={<Button variant="outline" asChild><Link to="/channels">All channels</Link></Button>}
        />
      </ListCard>
    );
  }

  const feedUrl = userId ? `${window.location.origin}/feeds/${userId}/${collection.id}.xml` : '';
  // The podcast:// scheme nudges iOS to open the feed in Apple Podcasts (which has no in-app "add by URL").
  const podcastUrl = feedUrl.replace(/^https?:\/\//, 'podcast://');

  return (
    <>
      <Link
        to="/channels"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />All channels
      </Link>

      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-accent">Channel</p>
          <h1 className="truncate text-2xl font-semibold tracking-tight">{collection.name}</h1>
          {/* Description spans the full width under the title rather than squeezing beside the actions. */}
          <div className="mt-2 max-w-2xl">
            <CollapsibleDescription text={collection.description} />
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button onClick={copyFeed} variant="outline" title="Copy this channel's RSS feed URL">
            {copiedFeed ? <Check /> : <Copy />}
            {copiedFeed ? 'Copied' : 'Copy feed URL'}
          </Button>
          {podcastUrl && (
            <Button asChild variant="outline" title="Add to Apple Podcasts">
              <a href={podcastUrl}>
                <Podcast className="text-plum" />Apple Podcasts
              </a>
            </Button>
          )}
          <Button variant="outline" size="icon" title="Edit channel" aria-label="Edit channel" onClick={() => setEditingChannel(true)}>
            <Pencil />
          </Button>
        </div>
      </div>

      <div className="space-y-5">
        <Tabs
          label="Channel views"
          value={tab}
          onChange={setTab}
          tabs={[
            { key: 'episodes', label: 'Episodes', count: items.length },
            { key: 'backlog', label: 'Backlog', count: pendingBacklogCount },
          ]}
        />

        {tab === 'episodes' && (
          <TabPanel tabKey="episodes">
            {items.length === 0 ? (
              <ListCard>
                <ListEmpty
                  icon={AudioLines}
                  title="No recordings in this channel yet"
                  hint="Recordings are created through the MCP server or REST API. See API keys for setup."
                  action={<Button variant="outline" asChild><Link to="/keys">Set up an API key</Link></Button>}
                />
              </ListCard>
            ) : (
              <ListCard>
                <ListBar>
                  <span>{items.length} {items.length === 1 ? 'episode' : 'episodes'}, newest first</span>
                </ListBar>
                <ListRows>
                  {items.map((r) => (
                    <RecordingRow
                      key={r.id}
                      recording={r}
                      onUpdate={(fresh) => setItems((prev) => prev.map((x) => x.id === fresh.id ? fresh : x))}
                      onEdit={() => setEditing(r)}
                      onMove={() => setMoving(r)}
                      onDelete={() => setDeleting(r)}
                    />
                  ))}
                </ListRows>
              </ListCard>
            )}
          </TabPanel>
        )}

        {tab === 'backlog' && id && (
          <TabPanel tabKey="backlog">
            <BacklogSection collectionId={id} onPendingCountChange={setPendingBacklogCount} />
          </TabPanel>
        )}
      </div>

      {editing && (
        <EditRecordingDialog
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(null)}
          recording={editing}
          onSaved={handleEdited}
        />
      )}

      {moving && (
        <MoveRecordingDialog
          open={!!moving}
          onOpenChange={(open) => !open && setMoving(null)}
          recording={moving}
          onMoved={handleMoved}
        />
      )}

      <AudioCollectionFormDialog
        open={editingChannel}
        onOpenChange={setEditingChannel}
        editing={collection}
        onSaved={setCollection}
      />

      <ConfirmDialog
        open={!!deleting}
        title="Delete recording"
        description={deleting ? `“${deleting.chapterTitle || deleting.name}” and its audio file will be removed from the feed.` : undefined}
        busy={deleteBusy}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}

function RecordingRow({
  recording,
  onUpdate,
  onEdit,
  onMove,
  onDelete,
}: {
  recording: TtsRecordingV1;
  onUpdate: (r: TtsRecordingV1) => void;
  onEdit: () => void;
  onMove: () => void;
  onDelete: () => void;
}) {
  const live = useRecordingStatus(recording);
  useEffect(() => { if (live && live !== recording) onUpdate(live); }, [live, recording, onUpdate]);

  if (!live) return null;

  const downloadName = `${live.chapterTitle || live.name || 'recording'}.mp3`;

  return (
    <div className="space-y-3 p-5">
      <AudioPlayer
        recording={live}
        className="rounded-none border-0 bg-transparent p-0"
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="iconSm" aria-label="Recording actions">
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil />Edit…
              </DropdownMenuItem>
              {live.status === 'Ready' && live.filePath && (
                <DropdownMenuItem asChild>
                  <a href={withCacheBust(live.filePath, live.updatedAt ?? live.durationSeconds)} download={downloadName}>
                    <Download />Download
                  </a>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={onMove}>
                <FolderInput />Move…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onDelete} className="text-danger [&_svg]:!text-danger">
                <Trash2 />Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
      {live.status === 'Failed' && live.errorMessage && (
        <Callout tone="danger" className="text-xs">{live.errorMessage}</Callout>
      )}
    </div>
  );
}
