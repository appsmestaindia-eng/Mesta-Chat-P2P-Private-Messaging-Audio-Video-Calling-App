import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  Flame,
  Link2,
  LayoutDashboard,
  Users,
  Flag,
  ShieldAlert,
  ScrollText,
  FileText,
  SlidersHorizontal,
  ArrowLeft,
  LogOut,
  Menu,
  Moon,
  Sun,
  Mail,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/common/Logo';

const NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users, end: false },
  { to: '/admin/reports', label: 'Reports', icon: Flag, end: false },
  { to: '/admin/security', label: 'Security logs', icon: ShieldAlert, end: false },
  { to: '/admin/audit', label: 'Audit history', icon: ScrollText, end: false },
  { to: '/admin/policies', label: 'Policies & Legal', icon: FileText, end: false },
  { to: '/admin/settings', label: 'Configuration', icon: SlidersHorizontal, end: false },
  { to: '/admin/firebase', label: 'Firebase (FCM)', icon: Flame, end: false },
  { to: '/admin/deep-links', label: 'Deep Links & App Links', icon: Link2, end: false },
  { to: '/admin/email', label: 'Email Service', icon: Mail, end: false },
];

export function AdminLayout() {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  const items = (onNavigate?: () => void) =>
    NAV.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'flex min-h-12 items-center gap-3 rounded-md px-3 text-sm transition-colors',
            isActive
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )
        }
      >
        <item.icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </NavLink>
    ));

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card md:flex">
        <div className="px-5 pt-5">
          <Logo size="md" showTagline name="Mesta Chat" />
          <p className="ed-meta mt-3">Super Admin</p>
        </div>
        <div className="sig-masthead-rule mx-5 mt-3" />
        <nav className="flex flex-1 flex-col gap-1 p-3">{items()}</nav>
        <div className="border-t border-border p-3">
          <NavLink
            to="/app"
            className="flex min-h-12 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Mesta
          </NavLink>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              navigate('/');
            }}
            className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur md:h-16 md:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-sidebar p-0">
              <SheetTitle className="sr-only">Admin navigation</SheetTitle>
              <div className="px-5 pt-5">
                <Logo size="md" showTagline name="Mesta Chat" />
                <p className="ed-meta mt-3">Super Admin</p>
              </div>
              <div className="sig-masthead-rule mx-5 mt-3" />
              <nav className="flex flex-col gap-1 p-3">{items(() => setOpen(false))}</nav>
            </SheetContent>
          </Sheet>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">Administration</p>
            <p className="truncate text-xs text-muted-foreground">
              {profile ? `@${profile.username}` : ''}
            </p>
          </div>

          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </header>

        <main className="min-w-0 flex-1 overflow-x-hidden p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
