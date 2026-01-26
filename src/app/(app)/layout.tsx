import Image from "next/image";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AppSidebar } from "@/components/app-sidebar";
import { PWAInstallPrompt, BottomNav } from "@/components/pwa";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/auth/signin");
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop Sidebar - Hidden on mobile */}
      <div className="hidden md:block">
        <AppSidebar user={session.user} />
      </div>
      
      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-muted/30">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 md:hidden bg-background/80 backdrop-blur-xl border-b border-border px-4 py-3 pt-safe">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center">
                <span className="text-white text-sm font-bold">₹</span>
              </div>
              <span className="font-semibold">AI Money Tracker</span>
            </div>
            {session.user.image ? (
              <Image
                src={session.user.image}
                alt={session.user.name || "User"}
                width={32}
                height={32}
                className="w-8 h-8 rounded-full"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white text-sm font-medium">
                {session.user.name?.[0] || session.user.email?.[0] || "U"}
              </div>
            )}
          </div>
        </header>
        
        {/* Page Content - with bottom padding for mobile nav */}
        <div className="container mx-auto p-4 md:p-6 pb-24 md:pb-6">
          {children}
        </div>
      </main>
      
      {/* Mobile Bottom Navigation */}
      <BottomNav />
      
      {/* PWA Install Prompt */}
      <PWAInstallPrompt />
    </div>
  );
}
