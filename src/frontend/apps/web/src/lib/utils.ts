import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNowStrict, isValid } from 'date-fns';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// Re-recording overwrites the mp3 at the same URL, so any consumer of a recording's filePath
// (player src, download link) must append the last-updated token or the browser serves stale audio.
export function withCacheBust(url: string, version: string | number | null | undefined): string {
  return `${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(version ?? '')}`;
}

/** "3 minutes ago" for a timestamp, or an em dash when it's missing. */
export function relativeTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (!isValid(d)) return '—';
  return formatDistanceToNowStrict(d, { addSuffix: true });
}

/** A compact absolute timestamp for monospace cells and tooltips. */
export function absoluteTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return isValid(d) ? format(d, 'yyyy-MM-dd HH:mm:ss') : '—';
}

/** Initials for an avatar: two letters from the name, else the first letter of the email. */
export function initials(name?: string | null, email?: string | null): string {
  if (name?.trim()) {
    return name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }
  return email?.slice(0, 1).toUpperCase() ?? 'U';
}
