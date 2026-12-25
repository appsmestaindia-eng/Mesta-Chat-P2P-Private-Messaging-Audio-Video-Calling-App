import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import IntersectObserver from '@/components/common/IntersectObserver';
import { Toaster } from '@/components/ui/sonner';
import { RouteGuard } from '@/components/common/RouteGuard';
import { AppLockGate } from '@/components/security/AppLockGate';
import { AppLayout } from '@/components/layouts/AppLayout';
import { AdminLayout } from '@/components/layouts/AdminLayout';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { CallProvider } from '@/contexts/CallContext';
import { GroupCallProvider } from '@/contexts/GroupCallContext';
import { useAndroidBack } from '@/hooks/useAndroidBack';
import { useNotificationReply } from '@/hooks/useNotificationReply';
import { useCallNotificationAction } from '@/hooks/useCallNotificationAction';
import { adminRoutes, appRoutes, publicRoutes } from './routes';

// Mounts the notification-reply receiver inside the auth tree so it can read
// the session before sending anything.
const NotificationReplyBridge: React.FC = () => {
  useNotificationReply();
  useCallNotificationAction();
  useAndroidBack();
  return null;
};

const App: React.FC = () => {
  return (
    <Router>
      <ThemeProvider>
        <AuthProvider>
          <CallProvider>
            <GroupCallProvider>
            <NotificationReplyBridge />
            <IntersectObserver />
            <AppLockGate>
            <Routes>
              {publicRoutes.map((route) => (
                <Route key={route.path} path={route.path} element={route.element} />
              ))}

              <Route
                path="/app"
                element={
                  <RouteGuard>
                    <AppLayout />
                  </RouteGuard>
                }
              >
                {appRoutes.map((route) => (
                  <Route
                    key={route.path || 'index'}
                    index={route.path === ''}
                    path={route.path || undefined}
                    element={route.element}
                  />
                ))}
              </Route>

              <Route
                path="/admin"
                element={
                  <RouteGuard requireAdmin>
                    <AdminLayout />
                  </RouteGuard>
                }
              >
                {adminRoutes.map((route) => (
                  <Route
                    key={route.path || 'index'}
                    index={route.path === ''}
                    path={route.path || undefined}
                    element={route.element}
                  />
                ))}
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </AppLockGate>
            <Toaster />
            </GroupCallProvider>
          </CallProvider>
        </AuthProvider>
      </ThemeProvider>
    </Router>
  );
};

export default App;
