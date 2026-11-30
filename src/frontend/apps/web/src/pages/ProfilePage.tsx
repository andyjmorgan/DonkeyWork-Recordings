import { PageHeader } from '@/components/PageHeader';
import { initials } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);

  const rows: { label: string; value?: string; mono?: boolean }[] = [
    { label: 'Name', value: user?.name },
    { label: 'Username', value: user?.username, mono: true },
    { label: 'Email', value: user?.email },
    { label: 'User ID', value: user?.id, mono: true },
  ];

  return (
    <>
      <PageHeader title="Profile" description="Who you're signed in as. API keys and MCP setup live under API keys." />

      <section className="max-w-2xl rounded-2xl border border-border bg-card">
        <div className="flex items-center gap-4 border-b border-border p-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-elevated text-sm font-semibold">
            {initials(user?.name, user?.email)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user?.name ?? user?.username ?? 'Signed in'}</p>
            {user?.email && <p className="mt-0.5 truncate text-xs text-muted-foreground">{user.email}</p>}
          </div>
        </div>
        <dl className="divide-y divide-border">
          {rows.map((row) => (
            <div key={row.label} className="grid gap-1 px-5 py-3 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground sm:pt-0.5">{row.label}</dt>
              <dd className={row.mono ? 'break-all font-mono text-xs leading-5' : 'break-words text-sm'}>{row.value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
