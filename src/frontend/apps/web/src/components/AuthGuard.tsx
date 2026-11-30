import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isTokenExpired = useAuthStore((s) => s.isTokenExpired);
  const refreshTokens = useAuthStore((s) => s.refreshTokens);
  const logout = useAuthStore((s) => s.logout);

  useEffect(() => {
    if (isAuthenticated && isTokenExpired()) {
      refreshTokens().then((result) => {
        if (!result.ok && result.reason === 'rejected') {
          logout();
        }
      });
    }
  }, [isAuthenticated, isTokenExpired, refreshTokens, logout]);

  if (!isAuthenticated) {
    // Signed out on a guarded route: show the sign-in screen and remember where they were headed.
    return <Navigate to="/" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  return <>{children}</>;
}
