import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusPill, type Tone } from '@/components/StatusPill';
import { cn, withCacheBust } from '@/lib/utils';
import type { TtsRecordingV1 } from '@/lib/api';

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

function fmt(seconds: number): string {
  if (!isFinite(seconds) || seconds <= 0) return '00:00';
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${r.toString().padStart(2, '0')}`
    : `${m.toString().padStart(2, '0')}:${r.toString().padStart(2, '0')}`;
}

function Transcript({ text }: { text?: string | null }) {
  if (!text) return null;
  return <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">{text}</p>;
}

const STATUS: Record<TtsRecordingV1['status'], { tone: Tone; label: string }> = {
  Pending: { tone: 'muted', label: 'Queued' },
  Generating: { tone: 'info', label: 'Generating' },
  Ready: { tone: 'success', label: 'Ready' },
  Failed: { tone: 'danger', label: 'Failed' },
};

export function AudioPlayer({ recording, className, actions }: { recording: TtsRecordingV1; className?: string; actions?: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(recording.durationSeconds || 0);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    setIsPlaying(false);
    setPosition(0);
    setDuration(recording.durationSeconds || 0);
  }, [recording.id, recording.durationSeconds]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  const cycleSpeed = () => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length]);

  const togglePlay = async () => {
    const a = audioRef.current;
    if (!a) return;
    if (isPlaying) {
      a.pause();
    } else {
      try {
        await a.play();
      } catch {
        // user gesture required / network issue — leave UI in paused state
      }
    }
  };

  const seek = (delta: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.max(0, Math.min(a.duration || duration, a.currentTime + delta));
    setPosition(a.currentTime);
  };

  const onScrub = (event: React.ChangeEvent<HTMLInputElement>) => {
    const a = audioRef.current;
    if (!a) return;
    const pct = Number(event.target.value);
    a.currentTime = (pct / 100) * (a.duration || duration);
    setPosition(a.currentTime);
  };

  const isReady = recording.status === 'Ready' && recording.filePath;
  const pct = duration > 0 ? (position / duration) * 100 : 0;

  const srcUrl = isReady
    ? withCacheBust(recording.filePath, recording.updatedAt ?? recording.durationSeconds)
    : undefined;

  return (
    <div data-testid="audio-player" className={cn('space-y-4 rounded-2xl border border-border bg-card p-5', className)}>
      <audio
        ref={audioRef}
        src={srcUrl}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => { setIsPlaying(false); setPosition(duration); }}
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          e.currentTarget.playbackRate = speed;
          if (isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDuration(e.currentTarget.duration);
          }
        }}
      />

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{recording.chapterTitle || recording.name}</div>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-2">
            {recording.status === 'Ready' ? (
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {fmt(position)} / {fmt(duration)}
              </span>
            ) : (
              <>
                <StatusPill tone={STATUS[recording.status].tone}>{STATUS[recording.status].label}</StatusPill>
                {recording.statusDetail && (
                  <span className="truncate text-xs text-muted-foreground">{recording.statusDetail}</span>
                )}
              </>
            )}
          </div>
        </div>
        {actions && <div className="-mr-1 -mt-1 shrink-0">{actions}</div>}
      </div>

      <input
        type="range"
        min={0}
        max={100}
        value={isReady ? pct : Math.round((recording.progress ?? 0) * 100)}
        onChange={onScrub}
        disabled={!isReady}
        className="w-full cursor-pointer accent-accent disabled:cursor-default"
      />

      <div className="relative flex items-center justify-center gap-2">
        <Button onClick={() => seek(-15)} variant="outline" size="icon" disabled={!isReady} title="Back 15s">
          <SkipBack />
        </Button>
        <Button
          onClick={togglePlay}
          variant="primary"
          size="icon"
          className="size-11 rounded-full"
          disabled={!isReady}
          title={isReady ? (isPlaying ? 'Pause' : 'Play') : recording.status}
        >
          {!isReady ? <Loader2 className="!size-5 animate-spin" /> : isPlaying ? <Pause className="!size-5" /> : <Play className="ml-0.5 !size-5" />}
        </Button>
        <Button onClick={() => seek(15)} variant="outline" size="icon" disabled={!isReady} title="Forward 15s">
          <SkipForward />
        </Button>
        <div className="absolute inset-y-0 right-0 flex items-center">
          <Button
            onClick={cycleSpeed}
            variant="outline"
            size="sm"
            disabled={!isReady}
            className="shrink-0 px-2 font-mono tabular-nums"
            title="Playback speed"
          >
            {speed}×
          </Button>
        </div>
      </div>

      {recording.transcript && (
        <details className="border-t border-border pt-3">
          <summary className="cursor-pointer select-none text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground">
            Transcript
          </summary>
          <Transcript text={recording.transcript} />
        </details>
      )}
    </div>
  );
}
