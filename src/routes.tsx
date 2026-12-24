import { isNativeApp } from '@/lib/platform';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import InviteLandingPage from './pages/auth/InviteLandingPage';
import RegisterPage from './pages/auth/RegisterPage';
import PublicPoliciesPage from './pages/PublicPoliciesPage';
import VerifyPage from './pages/auth/VerifyPage';
import AuthConfirmPage from './pages/auth/AuthConfirmPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import SuspendedPage from './pages/auth/SuspendedPage';
import PrivacyPage from './pages/PrivacyPage';
import BrandPreviewPage from './pages/app/BrandPreviewPage';
import SecretChatsPage from './pages/app/SecretChatsPage';
import ChatsPage from './pages/app/ChatsPage';
import ChatRoomPage from './pages/app/ChatRoomPage';
import UserProfilePage from './pages/app/UserProfilePage';
import ChatLinkRedirect from './pages/ChatLinkRedirect';
import GroupInvitePage from './pages/app/GroupInvitePage';
import JoinGroupPage from './pages/app/JoinGroupPage';
import FindFriendsPage from './pages/app/FindFriendsPage';
import ShareTargetPage from './pages/app/ShareTargetPage';
import CallsPage from './pages/app/CallsPage';
import MovementsPage from './pages/app/MovementsPage';
import ProfilePage from './pages/app/ProfilePage';
import ReferralsPage from './pages/app/ReferralsPage';
import SettingsPage from './pages/app/SettingsPage';
import PrivacyCenterPage from './pages/app/PrivacyCenterPage';
import NotificationSettingsPage from './pages/app/NotificationSettingsPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminFeedbackPage from './pages/admin/AdminFeedbackPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminSecurityPage from './pages/admin/AdminSecurityPage';
import SecurityPage from './pages/app/SecurityPage';
import LinkedDevicesPage from './pages/app/LinkedDevicesPage';
import GroupSettingsPage from './pages/app/GroupSettingsPage';
import AdminAuditPage from './pages/admin/AdminAuditPage';
import AdminPoliciesPage from './pages/admin/AdminPoliciesPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminNotificationsPage from './pages/admin/AdminNotificationsPage';
import AdminFirebasePage from './pages/admin/AdminFirebasePage';
import AdminDeepLinksPage from './pages/admin/AdminDeepLinksPage';
import AdminEmailPage from './pages/admin/AdminEmailPage';
import NotificationCenterPage from './pages/app/NotificationCenterPage';
import NativeDiagnosticsPage from './pages/app/NativeDiagnosticsPage';

export interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
  public?: boolean;
}

/** Rendered at the root, outside any authenticated shell. */
export const publicRoutes: RouteConfig[] = [
  {
    name: 'Landing',
    path: '/',
    element: isNativeApp() ? <Navigate to="/app" replace /> : <LandingPage />,
    public: true,
  },
  { name: 'Login', path: '/login', element: <LoginPage />, public: true },
  { name: 'Register', path: '/register', element: <RegisterPage />, public: true },
  { name: 'Invite', path: '/invite/:code', element: <InviteLandingPage />, public: true },
  { name: 'Verify email', path: '/verify', element: <VerifyPage />, public: true },
  { name: 'Confirm link', path: '/auth/confirm', element: <AuthConfirmPage />, public: true },
  { name: 'Password recovery', path: '/forgot-password', element: <ForgotPasswordPage />, public: true },
  { name: 'Suspended', path: '/suspended', element: <SuspendedPage />, public: true },
  { name: 'Privacy policy', path: '/privacy', element: <PrivacyPage />, public: true },
  { name: 'Policies', path: '/policies', element: <PublicPoliciesPage />, public: true },
  {
    name: 'Policy detail',
    path: '/policies/:policyKey',
    element: <PublicPoliciesPage />,
    public: true,
  },
  { name: 'Join group', path: '/join/:token', element: <JoinGroupPage />, public: true },
  // Android and shared links use /chat/:id. Rewriting to /app?chat= keeps the
  // login guard able to return the user to the same conversation afterwards.
  { name: 'Chat link', path: '/chat/:conversationId', element: <ChatLinkRedirect />, public: true },
];

/** Nested under /app inside AppLayout. */
export const appRoutes: RouteConfig[] = [
  { name: 'Chats', path: '', element: <ChatsPage /> },
  { name: 'Chat room', path: 'chats/:conversationId', element: <ChatRoomPage /> },
  // Deep-link alias. Android and shared links use the singular form; it opens
  // the same screen without changing any existing navigation.
  { name: 'Chat room (deep link)', path: 'chat/:conversationId', element: <ChatRoomPage /> },
  { name: 'Group invite', path: 'chats/:conversationId/invite', element: <GroupInvitePage /> },
  { name: 'Find friends', path: 'find', element: <FindFriendsPage /> },
  { name: 'Share to chat', path: 'share', element: <ShareTargetPage /> },
  { name: 'Calls', path: 'calls', element: <CallsPage /> },
  { name: 'Movements', path: 'movements', element: <MovementsPage /> },
  { name: 'Profile', path: 'profile', element: <ProfilePage /> },
  { name: 'User profile (deep link)', path: 'profile/:userIdOrUsername', element: <UserProfilePage /> },
  { name: 'Settings', path: 'settings', element: <SettingsPage /> },
  { name: 'Brand preview', path: 'brand-preview', element: <BrandPreviewPage /> },
  { name: 'Secret chats', path: 'secret', element: <SecretChatsPage /> },
  { name: 'Privacy center', path: 'privacy', element: <PrivacyCenterPage /> },
  { name: 'Notifications', path: 'notifications', element: <NotificationSettingsPage /> },
  { name: 'Native diagnostics', path: 'diagnostics', element: <NativeDiagnosticsPage /> },
  { name: 'Activity', path: 'activity', element: <NotificationCenterPage /> },
  { name: 'Security', path: 'security', element: <Navigate to="/app/settings" replace /> },
  { name: 'Linked devices', path: 'sessions', element: <LinkedDevicesPage /> },
  { name: 'My referrals', path: 'referrals', element: <ReferralsPage /> },
  { name: 'Group settings', path: 'chats/:conversationId/settings', element: <GroupSettingsPage /> },
];

/** Nested under /admin inside AdminLayout. */
export const adminRoutes: RouteConfig[] = [
  { name: 'Overview', path: '', element: <AdminDashboardPage /> },
  { name: 'Users', path: 'users', element: <AdminUsersPage /> },
  { name: 'Feedback', path: 'feedback', element: <AdminFeedbackPage /> },
  { name: 'Reports', path: 'reports', element: <AdminReportsPage /> },
  { name: 'Security logs', path: 'security', element: <AdminSecurityPage /> },
  { name: 'Audit history', path: 'audit', element: <AdminAuditPage /> },
  { name: 'Policies & Legal', path: 'policies', element: <AdminPoliciesPage /> },
  { name: 'Configuration', path: 'settings', element: <AdminSettingsPage /> },
  { name: 'Notifications', path: 'notifications', element: <AdminNotificationsPage /> },
  { name: 'Firebase (FCM)', path: 'firebase', element: <AdminFirebasePage /> },
  { name: 'Deep Links & App Links', path: 'deep-links', element: <AdminDeepLinksPage /> },
  { name: 'Email Service', path: 'email', element: <AdminEmailPage /> },
];

export const routes: RouteConfig[] = [...publicRoutes, ...appRoutes, ...adminRoutes];
