'use client';

import { useAuth } from '@/lib/auth-context';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { 
  LayoutDashboard, 
  Receipt, 
  Calendar, 
  Search, 
  MessageSquare,
  LogOut,
  Menu,
  X,
  User,
  ChevronDown,
  Plus,
  Wallet,
  Flame,
  Hourglass,
  Trophy,
  Users,
  GraduationCap,
  CreditCard,
  BarChart3,
  Settings,
  Zap
} from 'lucide-react';
import { QuickAddModal } from '@/components/quick-add-modal';
import { OnboardingTour } from '@/components/onboarding-tour';
import { StreakModal } from '@/components/streak-modal';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { ThemeToggle } from '@/components/theme-toggle';

const navGroups = [
  {
    label: 'Core',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/smart-tracker', label: 'Smart Tracker', icon: Zap },
      { href: '/transactions', label: 'Daily Expense', icon: Receipt },
      { href: '/budgets', label: 'Budgets', icon: Wallet },
      { href: '/recurring', label: 'Recurring', icon: Calendar },
    ],
  },
  {
    label: 'Insights',
    items: [
      { href: '/reviews', label: 'Reviews', icon: BarChart3 },
      { href: '/assistant', label: 'AI Assistant', icon: MessageSquare },
      { href: '/search', label: 'Search', icon: Search },
    ],
  },
  {
    label: 'More',
    items: [
      { href: '/debt', label: 'Debt Tracker', icon: CreditCard },
      { href: '/challenges', label: 'Challenges', icon: Trophy },
      { href: '/learn', label: 'Learn', icon: GraduationCap },
      { href: '/family', label: 'Family', icon: Users },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [streakModalOpen, setStreakModalOpen] = useState(false);

  // Fetch streak status - wait for user to be fully loaded
  // Streaks change at most once per day, so no need for frequent polling
  const { data: streakData } = useQuery({
    queryKey: ['streak-status', user?.id],
    queryFn: () => api.getStreakStatus(),
    enabled: !!user && !loading,
    retry: 2,
    retryDelay: 1000,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes (streaks rarely change)
    gcTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Header Bar */}
      <header className="fixed top-0 left-0 right-0 h-14 bg-background border-b z-50 flex items-center justify-between px-4">
        {/* Left: Mobile menu + Logo + Streak */}
        <div className="flex items-center gap-3">
          <button
            className="lg:hidden p-2 hover:bg-accent rounded-md"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link href="/dashboard" className="font-bold text-lg">
            Money Tracker
          </Link>
          
          {/* Streak Display */}
          {streakData && (
            <button
              onClick={() => setStreakModalOpen(true)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all hover:scale-105 cursor-pointer ${
                streakData.isExpiring
                  ? 'bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/50'
                  : streakData.currentStreak > 0
                  ? 'bg-gradient-to-r from-orange-500/10 to-red-500/10'
                  : 'bg-muted/50'
              }`}
            >
              <Flame className={`h-4 w-4 ${streakData.currentStreak > 0 ? 'text-warning' : 'text-muted-foreground'}`} />
              <span className={`font-bold text-sm ${streakData.currentStreak > 0 ? 'text-warning' : 'text-muted-foreground'}`}>
                {streakData.currentStreak}
              </span>
              {streakData.isExpiring && (
                <Hourglass className="h-3.5 w-3.5 text-warning animate-pulse" />
              )}
              {streakData.milestone?.current?.special && (
                <span className="text-xs">{streakData.milestone.current.icon}</span>
              )}
              {streakData.canRestore && (
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
              )}
            </button>
          )}
        </div>

        {/* Right: Notifications + User Menu */}
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <NotificationBell />
          <div className="relative">
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-accent transition-colors"
            aria-label="User menu"
            aria-expanded={userMenuOpen}
            aria-haspopup="true"
          >
            <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
              <User size={16} className="text-primary" />
            </div>
            <span className="hidden sm:block text-sm font-medium max-w-[150px] truncate">
              {user.email}
            </span>
            <ChevronDown size={16} className={`transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* User Dropdown Menu */}
          {userMenuOpen && (
            <>
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setUserMenuOpen(false)}
              />
              <div className="absolute right-0 top-full mt-2 w-56 bg-background border rounded-lg shadow-lg z-50 py-2">
                <div className="px-4 py-2 border-b">
                  <p className="text-sm font-medium truncate">{user.email}</p>
                  <p className="text-xs text-muted-foreground">Signed in</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
        </div>
      </header>

      <div className="flex flex-1 pt-14">
        {/* Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-card border-r transform transition-transform duration-200 ease-in-out pt-14 lg:pt-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="flex flex-col h-full">
            <nav className="flex-1 px-4 py-4 overflow-y-auto scrollbar-thin" aria-label="Main navigation">
              {navGroups.map((group, groupIdx) => (
                <div key={group.label} className={groupIdx > 0 ? 'mt-4' : ''}>
                  <p className="px-3 mb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {group.label}
                  </p>
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
                      return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                            isActive
                              ? 'bg-primary text-primary-foreground font-medium'
                              : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                          }`}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => setSidebarOpen(false)}
                        >
                          <item.icon size={18} />
                          <span>{item.label}</span>
                        </Link>
                      </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 lg:ml-0">
          <div className="p-4 lg:p-8">{children}</div>
        </main>

        {/* Mobile overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-30 lg:hidden pt-14"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </div>

      {/* Floating Action Button */}
      <button
        onClick={() => setQuickAddOpen(true)}
        className="fixed bottom-6 right-6 lg:bottom-8 lg:right-8 z-50 w-14 h-14 bg-primary text-primary-foreground rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105 flex items-center justify-center"
        aria-label="Add transaction"
      >
        <Plus size={24} />
      </button>

      {/* Quick Add Modal */}
      <QuickAddModal open={quickAddOpen} onOpenChange={setQuickAddOpen} />

      {/* Onboarding Tour */}
      <OnboardingTour />

      {/* Streak Modal */}
      <StreakModal open={streakModalOpen} onOpenChange={setStreakModalOpen} />
    </div>
  );
}
