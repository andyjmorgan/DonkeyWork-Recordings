import { useEffect, useState } from 'react';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { collections, recordings, type AudioCollectionV1, type TtsRecordingV1 } from '@/lib/api';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recording: TtsRecordingV1;
  onMoved: (recording: TtsRecordingV1) => void;
}

export function MoveRecordingDialog({ open, onOpenChange, recording, onMoved }: Props) {
  const [target, setTarget] = useState<string>(recording.collectionId ?? '');
  const [allCollections, setAllCollections] = useState<AudioCollectionV1[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTarget(recording.collectionId ?? '');
    collections.list(0, 200)
      .then((r) => setAllCollections(r.items))
      .catch(() => toast.error('Could not load channels'));
  }, [open, recording.collectionId]);

  const handleSubmit = async () => {
    if (!target) {
      toast.error('Pick a target channel.');
      return;
    }
    setSubmitting(true);
    try {
      const moved = await recordings.move(recording.id, { collectionId: target });
      toast.success('Moved');
      onMoved(moved);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Move failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Move recording</DialogTitle>
          <DialogDescription>
            Reassign “{recording.chapterTitle || recording.name}” to another channel.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <FormField label="Target channel" htmlFor="target">
          <Select value={target} onValueChange={setTarget}>
            <SelectTrigger id="target"><SelectValue placeholder="Pick a channel" /></SelectTrigger>
            <SelectContent>
              {allCollections.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          </FormField>
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button type="button" variant="primary" onClick={handleSubmit} disabled={submitting || !target}>
            {submitting ? 'Moving…' : 'Move'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
