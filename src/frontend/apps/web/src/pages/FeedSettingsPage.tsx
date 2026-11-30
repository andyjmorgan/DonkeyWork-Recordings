import { useEffect, useState } from 'react';
import { Copy, Check, Podcast } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/PageHeader';
import { FormField, FormSection } from '@/components/FormField';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { feedSettings, type FeedSettingsV1, type UpdateFeedSettingsRequest } from '@/lib/api';
import { toast } from 'sonner';

export function FeedSettingsPage() {
  const [loaded, setLoaded] = useState<FeedSettingsV1 | null>(null);
  const [draft, setDraft] = useState<UpdateFeedSettingsRequest>({});
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    feedSettings.get()
      .then((s) => { setLoaded(s); setDraft(s); })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load feed settings'));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const saved = await feedSettings.update(draft);
      setLoaded(saved);
      setDraft(saved);
      toast.success('Feed settings saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSubmitting(false);
    }
  };

  const copyFeed = () => {
    if (!loaded) return;
    navigator.clipboard.writeText(loaded.masterFeedUrl);
    setCopied(true);
    toast.success('Master feed URL copied');
    setTimeout(() => setCopied(false), 2000);
  };

  if (!loaded) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <>
      <PageHeader
        title="Feed settings"
        description="The master feed aggregates every recording across your channels. These details are what podcast apps show for it."
      />

      <div className="max-w-3xl space-y-6">
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <FormSection title="Master feed URL">
            <div className="break-all rounded-lg border border-border bg-code px-3 py-2.5 font-mono text-xs text-code-foreground">
              {loaded.masterFeedUrl}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={copyFeed} variant="outline" size="sm">
                {copied ? <Check /> : <Copy />}
                {copied ? 'Copied' : 'Copy URL'}
              </Button>
              <Button asChild variant="outline" size="sm">
                <a href={loaded.masterFeedUrl.replace(/^https?:\/\//, 'podcast://')}>
                  <Podcast className="text-plum" />Apple Podcasts
                </a>
              </Button>
            </div>
          </FormSection>
        </section>

        <form onSubmit={handleSave} className="rounded-2xl border border-border bg-card">
          <div className="space-y-5 p-5">
            <FormSection title="Feed metadata">
              <div className="space-y-5">
                <FormField label="Title" htmlFor="title">
                  <Input id="title" value={draft.title ?? ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                </FormField>
                <FormField label="Description" htmlFor="description">
                  <Textarea id="description" value={draft.description ?? ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} rows={3} />
                </FormField>
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField label="Author" htmlFor="author">
                    <Input id="author" value={draft.author ?? ''} onChange={(e) => setDraft({ ...draft, author: e.target.value })} />
                  </FormField>
                  <FormField label="Author email" htmlFor="authorEmail">
                    <Input id="authorEmail" type="email" value={draft.authorEmail ?? ''} onChange={(e) => setDraft({ ...draft, authorEmail: e.target.value })} />
                  </FormField>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField label="Language" htmlFor="language">
                    <Input id="language" className="font-mono" value={draft.language ?? ''} onChange={(e) => setDraft({ ...draft, language: e.target.value })} placeholder="en-US" />
                  </FormField>
                  <FormField label="iTunes category" htmlFor="category">
                    <Input id="category" value={draft.itunesCategory ?? ''} onChange={(e) => setDraft({ ...draft, itunesCategory: e.target.value })} placeholder="Technology" />
                  </FormField>
                </div>
                <FormField label="Homepage link" htmlFor="link">
                  <Input id="link" type="url" className="font-mono" value={draft.link ?? ''} onChange={(e) => setDraft({ ...draft, link: e.target.value })} placeholder="https://…" />
                </FormField>
                <FormField label="Cover image URL" htmlFor="cover">
                  <Input id="cover" type="url" className="font-mono" value={draft.coverImagePath ?? ''} onChange={(e) => setDraft({ ...draft, coverImagePath: e.target.value })} placeholder="https://…" />
                </FormField>
                <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-elevated px-3 py-2.5">
                  <Label htmlFor="explicit" className="text-sm font-medium text-foreground">Explicit content</Label>
                  <Switch id="explicit" checked={draft.isExplicit ?? false} onCheckedChange={(v) => setDraft({ ...draft, isExplicit: v })} />
                </div>
              </div>
            </FormSection>
          </div>
          <div className="flex justify-end border-t border-border p-5">
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
