import { useAuthStore } from '@/store/auth';

// Sign-in is a hand-off to the backend, which kicks off the OAuth code flow and redirects to
// Keycloak. The SPA's own sign-in screen (`/`) only picks the identity provider: each button
// passes a Keycloak `kc_idp_hint` so the visitor skips straight to that provider. Expired-session
// bounces and hits on guarded routes while signed out also route through here.

const RETURN_TO_KEY = 'murmur.returnTo';

/** Start sign-in. `returnTo` is the in-app route to land on afterwards. */
export function login(returnTo?: string, idpHint?: string): void {
  const target = returnTo ?? `${window.location.pathname}${window.location.search}`;
  try {
    if (target.startsWith('/') && target !== '/' && !target.startsWith('/login')) {
      sessionStorage.setItem(RETURN_TO_KEY, target);
    }
  } catch {
    // Storage unavailable: we land on the default route instead.
  }
  const hint = idpHint ? `?idpHint=${encodeURIComponent(idpHint)}` : '';
  window.location.assign(`/api/v1/auth/login${hint}`);
}

/** Consume the route remembered before the IdP round-trip (default: the channels list). */
export function takeReturnTo(): string {
  try {
    const value = sessionStorage.getItem(RETURN_TO_KEY);
    sessionStorage.removeItem(RETURN_TO_KEY);
    if (value && value.startsWith('/') && !value.startsWith('//')) return value;
  } catch {
    // ignore
  }
  return '/channels';
}

/** Clear the local session and end the Keycloak session. */
export function logout(): void {
  const { idToken, logout: clear } = useAuthStore.getState();
  clear();
  const hint = idToken ? `?id_token_hint=${encodeURIComponent(idToken)}` : '';
  window.location.assign(`/api/v1/auth/logout${hint}`);
}
