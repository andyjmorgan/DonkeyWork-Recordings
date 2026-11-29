import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/Logo';
import { login, takeReturnTo } from '@/lib/auth';
import { useAuthStore } from '@/store/auth';

function parseJwt(token: string): Record<string, unknown> | null {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function LoginCallbackPage() {
  const navigate = useNavigate();
  const setTokens = useAuthStore((s) => s.setTokens);
  const setUser = useAuthStore((s) => s.setUser);

  const initial = useMemo(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const errorParam = params.get('error');
    if (errorParam) {
      const desc = params.get('error_description');
      return { error: desc || errorParam, params: null };
    }
    return { error: null, params };
  }, []);

  const [error, setError] = useState<string | null>(initial.error);

  useEffect(() => {
    if (initial.error || !initial.params) return;

    const accessToken = initial.params.get('access_token');
    const refreshToken = initial.params.get('refresh_token');
    const idToken = initial.params.get('id_token');
    const expiresIn = initial.params.get('expires_in');

    if (!accessToken) {
      setError('No access token received.');
      return;
    }

    setTokens(accessToken, refreshToken, parseInt(expiresIn || '300', 10), idToken);

    const payload = parseJwt(accessToken);
    if (payload) {
      setUser({
        id: String(payload.sub ?? ''),
        email: typeof payload.email === 'string' ? payload.email : undefined,
        name: typeof payload.name === 'string' ? payload.name : undefined,
        username: typeof payload.preferred_username === 'string' ? payload.preferred_username : undefined,
      });
    }

    window.history.replaceState(null, '', window.location.pathname);
    navigate(takeReturnTo(), { replace: true });
  }, [navigate, setTokens, setUser, initial]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-sm space-y-6 text-center">
        <Logo compact className="justify-center" imageClassName="size-16" />
        {error ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight">Sign-in failed</h1>
              <p className="text-sm text-muted-foreground">{error}</p>
            </div>
            <Button variant="primary" onClick={() => login('/channels')}>Try again</Button>
          </div>
        ) : (
          <div className="space-y-2">
            <h1 className="inline-flex items-center gap-2 text-2xl font-semibold tracking-tight">
              <Loader2 className="size-5 animate-spin text-accent" />
              Signing you in…
            </h1>
            <p className="text-sm text-muted-foreground">Hang tight.</p>
          </div>
        )}
      </div>
    </div>
  );
}
