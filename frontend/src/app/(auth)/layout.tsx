import Link from 'next/link';
import { Wallet } from 'lucide-react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-background to-muted/30 p-4">
      <div className="mb-8">
        <Link href="/" className="flex items-center gap-2 text-2xl font-bold">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <Wallet className="h-5 w-5 text-primary-foreground" />
          </div>
          Money Tracker
        </Link>
      </div>
      <div className="w-full max-w-md">
        {children}
      </div>
      <p className="mt-8 text-xs text-muted-foreground">
        &copy; {new Date().getFullYear()} AI Money Tracker. All rights reserved.
      </p>
    </div>
  );
}
