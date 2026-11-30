import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthGuard } from '@/components/AuthGuard';
import { AppLayout } from '@/components/layout/AppLayout';
import { useTokenRefresh } from '@/hooks/useTokenRefresh';
import { ChannelDetailPage } from '@/pages/ChannelDetailPage';
import { ChannelsListPage } from '@/pages/ChannelsListPage';
import { FeedSettingsPage } from '@/pages/FeedSettingsPage';
import { LoginPage } from '@/pages/LoginPage';
import { LoginCallbackPage } from '@/pages/LoginCallbackPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ApiKeysPage } from '@/pages/ApiKeysPage';

export function App() {
  useTokenRefresh();

  return (
    <Routes>
      {/* `/` is the sign-in screen; it redirects into the app when there is a session. */}
      <Route path="/" element={<LoginPage />} />
      <Route path="/login/callback" element={<LoginCallbackPage />} />
      <Route
        element={
          <AuthGuard>
            <AppLayout />
          </AuthGuard>
        }
      >
        <Route path="/channels" element={<ChannelsListPage />} />
        <Route path="/channels/:id" element={<ChannelDetailPage />} />
        <Route path="/feed-settings" element={<FeedSettingsPage />} />
        <Route path="/keys" element={<ApiKeysPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
