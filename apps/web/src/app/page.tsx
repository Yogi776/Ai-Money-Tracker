'use client';

import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { 
  Wallet, 
  TrendingUp, 
  PieChart, 
  Bot, 
  Shield, 
  Zap,
  CheckCircle2,
  ArrowRight,
  BarChart3,
  Calendar,
  Search,
  Sparkles,
  DollarSign,
  CreditCard,
  Banknote
} from 'lucide-react';

// Typing effect component
function TypingEffect({ texts, speed = 50 }: { texts: string[], speed?: number }) {
  const [currentTextIndex, setCurrentTextIndex] = useState(0);
  const [currentText, setCurrentText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const text = texts[currentTextIndex];
    const timeout = setTimeout(() => {
      if (!isDeleting) {
        if (currentText.length < text.length) {
          setCurrentText(text.slice(0, currentText.length + 1));
        } else {
          setTimeout(() => setIsDeleting(true), 2000);
        }
      } else {
        if (currentText.length > 0) {
          setCurrentText(text.slice(0, currentText.length - 1));
        } else {
          setIsDeleting(false);
          setCurrentTextIndex((prev) => (prev + 1) % texts.length);
        }
      }
    }, isDeleting ? speed / 2 : speed);
    return () => clearTimeout(timeout);
  }, [currentText, isDeleting, currentTextIndex, texts, speed]);

  return (
    <span className="text-primary">
      {currentText}
      <span className="animate-pulse">|</span>
    </span>
  );
}

// Floating icons component
function FloatingIcons() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {[DollarSign, CreditCard, Banknote, PieChart, TrendingUp, Wallet].map((Icon, i) => (
        <div
          key={i}
          className="absolute animate-float opacity-10"
          style={{
            left: `${10 + i * 15}%`,
            top: `${20 + (i % 3) * 20}%`,
            animationDelay: `${i * 0.5}s`,
            animationDuration: `${4 + i}s`,
          }}
        >
          <Icon className="w-8 h-8 sm:w-12 sm:h-12 text-primary" />
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const { user, loading, logout } = useAuth();
  const [isVisible, setIsVisible] = useState(false);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setIsVisible(true);
    
    const handleMouseMove = (e: MouseEvent) => {
      setMousePosition({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleLogout = async () => {
    await logout();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-muted/30 via-background to-muted/30 overflow-x-hidden">
      {/* Animated background gradient */}
      <div 
        className="fixed inset-0 opacity-30 pointer-events-none transition-all duration-1000"
        style={{
          background: `radial-gradient(600px circle at ${mousePosition.x}px ${mousePosition.y}px, hsl(var(--primary) / 0.15), transparent 40%)`,
        }}
      />

      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2 group cursor-pointer">
              <div className="w-8 h-8 bg-gradient-to-br from-primary to-primary/80 rounded-lg flex items-center justify-center transform group-hover:rotate-12 transition-transform duration-300">
                <Wallet className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-bold text-xl bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
                MoneyTracker
              </span>
            </div>
            <div className="flex items-center gap-4">
              {loading ? (
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              ) : user ? (
                <>
                  <span className="text-sm text-muted-foreground hidden sm:block">{user.email}</span>
                  <Button asChild variant="ghost" className="hover:scale-105 transition-transform">
                    <Link href="/dashboard">Dashboard</Link>
                  </Button>
                  <Button variant="outline" onClick={handleLogout} className="hover:scale-105 transition-transform">
                    Sign Out
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="ghost" className="hover:scale-105 transition-transform">
                    <Link href="/login">Sign In</Link>
                  </Button>
                  <Button asChild className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 hover:scale-105 hover:shadow-lg hover:shadow-primary/25 transition-all duration-300">
                    <Link href="/signup">Get Started Free</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <FloatingIcons />
        
        <div className="max-w-7xl mx-auto relative">
          <div className={`text-center max-w-4xl mx-auto transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
            <div className="inline-flex items-center gap-2 bg-primary/5 text-primary px-4 py-2 rounded-full text-sm font-medium mb-6 animate-bounce-slow">
              <Sparkles className="w-4 h-4 animate-pulse" />
              AI-Powered Finance Management
              <span className="flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </span>
            </div>
            
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-foreground mb-6">
              Take Control of Your{' '}
              <span className="relative">
                <span className="bg-gradient-to-r from-primary via-primary/80 to-primary/60 bg-clip-text text-transparent animate-gradient bg-300%">
                  Money
                </span>
                <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 8" fill="none">
                  <path 
                    d="M1 5.5Q50 1 100 5.5T199 5.5" 
                    stroke="url(#gradient)" 
                    strokeWidth="2" 
                    strokeLinecap="round"
                    className="animate-draw"
                  />
                  <defs>
                    <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" style={{ stopColor: 'hsl(var(--primary))' }} />
                      <stop offset="100%" style={{ stopColor: 'hsl(var(--primary) / 0.8)' }} />
                    </linearGradient>
                  </defs>
                </svg>
              </span>
            </h1>
            
            <p className={`text-xl text-muted-foreground mb-8 max-w-2xl mx-auto transition-all duration-1000 delay-300 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
              Track expenses, predict spending, and get personalized AI insights to optimize 
              your finances. Join thousands who&apos;ve transformed their financial lives.
            </p>
            
            <div className={`flex flex-col sm:flex-row gap-4 justify-center transition-all duration-1000 delay-500 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
              <Button asChild size="lg" className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 h-14 px-8 text-lg group hover:scale-105 hover:shadow-xl hover:shadow-primary/25 transition-all duration-300">
                <Link href="/signup" className="flex items-center gap-2">
                  Start Free Trial 
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-14 px-8 text-lg hover:scale-105 hover:bg-muted/30 transition-all duration-300 group">
                <Link href="/login" className="flex items-center gap-2">
                  <span className="relative flex h-3 w-3 mr-1">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                  </span>
                  View Live Demo
                </Link>
              </Button>
            </div>
            
            <p className="text-sm text-muted-foreground mt-4 flex items-center justify-center gap-4">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                No credit card required
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                Free forever
              </span>
            </p>
          </div>

          {/* Trust Badges */}
          <div className={`mt-16 flex flex-wrap justify-center gap-6 transition-all duration-1000 delay-700 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
            {[
              { icon: Shield, label: 'Secure & Private' },
              { icon: Zap, label: 'Fast & Responsive' },
              { icon: Bot, label: 'AI-Powered' },
              { icon: CheckCircle2, label: 'Open Source Ready' },
            ].map((badge, index) => (
              <div 
                key={badge.label}
                className="flex items-center gap-2 bg-background/80 backdrop-blur px-4 py-2 rounded-full border shadow-sm hover:shadow-md hover:scale-105 transition-all duration-300"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <badge.icon className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-foreground">{badge.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30 dark:bg-muted/10 relative overflow-hidden">
        {/* Animated background shapes */}
        <div className="absolute top-0 left-0 w-72 h-72 bg-primary/30 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
        <div className="absolute top-0 right-0 w-72 h-72 bg-primary/25 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>
        <div className="absolute bottom-0 left-1/2 w-72 h-72 bg-primary/20 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000"></div>
        
        <div className="max-w-7xl mx-auto relative">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Everything You Need to{' '}
              <span className="bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
                Manage Money
              </span>
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Powerful features designed to give you complete visibility and control over your finances.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              {
                icon: Wallet,
                title: 'Expense Tracking',
                description: 'Log expenses in seconds with smart categorization. Track where every dollar goes.',
                color: 'from-blue-500 to-blue-600',
                delay: 0,
              },
              {
                icon: TrendingUp,
                title: 'Smart Forecasting',
                description: 'AI predicts your future spending based on patterns. Never be surprised by bills.',
                color: 'from-purple-500 to-purple-600',
                delay: 100,
              },
              {
                icon: PieChart,
                title: 'Visual Analytics',
                description: 'Beautiful charts and insights help you understand spending at a glance.',
                color: 'from-orange-500 to-orange-600',
                delay: 200,
              },
              {
                icon: Calendar,
                title: 'Recurring Transactions',
                description: 'Automate tracking of subscriptions, bills, and regular income sources.',
                color: 'from-pink-500 to-pink-600',
                delay: 300,
              },
              {
                icon: Search,
                title: 'Smart Search',
                description: 'Find any transaction instantly with powerful keyword and semantic search.',
                color: 'from-cyan-500 to-cyan-600',
                delay: 400,
              },
              {
                icon: Bot,
                title: 'AI Assistant',
                description: 'Ask questions in plain English. Get instant answers about your finances.',
                color: 'from-primary to-primary/90',
                delay: 500,
              },
            ].map((feature, index) => (
              <div
                key={feature.title}
                className="group bg-card rounded-2xl p-6 shadow-sm border hover:shadow-2xl hover:shadow-primary/10 hover:-translate-y-2 transition-all duration-500 cursor-pointer"
                style={{ animationDelay: `${feature.delay}ms` }}
              >
                <div className={`w-14 h-14 bg-gradient-to-br ${feature.color} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 shadow-lg`}>
                  <feature.icon className="w-7 h-7 text-primary-foreground" />
                </div>
                <h3 className="text-xl font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground">{feature.description}</p>
                <div className="mt-4 flex items-center text-primary opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <span className="text-sm font-medium">Learn more</span>
                  <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Get Started in{' '}
              <span className="relative inline-block">
                <span className="bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">Minutes</span>
                <Sparkles className="absolute -top-1 -right-6 w-5 h-5 text-yellow-400 animate-pulse" />
              </span>
            </h2>
            <p className="text-lg text-muted-foreground">
              Three simple steps to financial clarity
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {[
              {
                step: '01',
                title: 'Create Your Account',
                description: 'Sign up for free in seconds. No credit card required.',
                icon: Zap,
              },
              {
                step: '02',
                title: 'Add Your Transactions',
                description: 'Log expenses and income. Set up recurring transactions.',
                icon: Wallet,
              },
              {
                step: '03',
                title: 'Get AI Insights',
                description: 'Receive personalized recommendations to optimize spending.',
                icon: Bot,
              },
            ].map((item, index) => (
              <div key={item.step} className="relative group">
                {index < 2 && (
                  <div className="hidden md:block absolute top-12 left-full w-full h-0.5 bg-gradient-to-r from-primary/30 to-transparent -translate-x-8">
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-primary animate-pulse"></div>
                  </div>
                )}
                <div className="relative">
                  <div className="text-6xl font-bold text-primary/10 group-hover:text-primary/20 transition-colors duration-300">
                    {item.step}
                  </div>
                  <div className="absolute top-4 left-16 w-12 h-12 bg-gradient-to-br from-primary to-primary/80 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:rotate-6 transition-all duration-300">
                    <item.icon className="w-6 h-6 text-primary-foreground" />
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-foreground mt-4 mb-2">{item.title}</h3>
                <p className="text-muted-foreground">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Assistant Highlight */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-foreground via-foreground/90 to-foreground dark:from-muted dark:via-primary/10 dark:to-muted relative overflow-hidden">
        {/* Animated grid background */}
        <div
          className="absolute inset-0 [mask-image:radial-gradient(ellipse_80%_50%_at_50%_50%,#000_70%,transparent_100%)]"
          style={{
            backgroundImage: 'linear-gradient(hsl(var(--primary) / 0.03) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary) / 0.03) 1px, transparent 1px)',
            backgroundSize: '50px 50px',
          }}
        />
        
        {/* Glowing orbs */}
        <div className="absolute top-20 left-20 w-32 h-32 bg-primary rounded-full filter blur-3xl opacity-20 animate-pulse"></div>
        <div className="absolute bottom-20 right-20 w-40 h-40 bg-primary rounded-full filter blur-3xl opacity-20 animate-pulse animation-delay-2000"></div>
        
        <div className="max-w-7xl mx-auto relative">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-6 border border-primary/20">
                <Bot className="w-4 h-4 animate-bounce" />
                Powered by AI
                <span className="flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                </span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-primary-foreground dark:text-foreground mb-6">
                Your Personal Finance{' '}
                <span className="bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
                  AI Assistant
                </span>
              </h2>
              <p className="text-lg text-muted-foreground mb-8">
                Ask anything about your finances in plain English. Our AI analyzes your data 
                and provides actionable insights to help you save more.
              </p>
              <ul className="space-y-4">
                {[
                  'How much did I spend on food this month?',
                  'What are my biggest expense categories?',
                  'How can I reduce my monthly spending?',
                  'Predict my expenses for next month',
                ].map((question, i) => (
                  <li key={question} className="flex items-center gap-3 text-muted-foreground group hover:text-primary-foreground dark:hover:text-foreground transition-colors">
                    <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0 group-hover:scale-110 transition-transform" />
                    <span>&quot;{question}&quot;</span>
                  </li>
                ))}
              </ul>
            </div>
            
            {/* Interactive Chat Demo */}
            <div className="bg-background/20 dark:bg-background/30 backdrop-blur rounded-2xl p-6 border border-muted-foreground/20 shadow-2xl">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary/80 rounded-full flex items-center justify-center animate-pulse">
                  <Bot className="w-5 h-5 text-primary-foreground" />
                </div>
                <div>
                  <div className="font-medium text-primary-foreground dark:text-foreground">AI Assistant</div>
                  <div className="text-sm text-primary flex items-center gap-1">
                    <span className="w-2 h-2 bg-primary rounded-full animate-pulse"></span>
                    Online - Ready to help
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="bg-background/10 dark:bg-background/20 rounded-lg p-3 text-muted-foreground text-sm animate-fade-in">
                  <TypingEffect 
                    texts={[
                      "How much did I spend on subscriptions?",
                      "Show my spending trends",
                      "What can I save this month?",
                      "Analyze my food expenses"
                    ]} 
                    speed={80}
                  />
                </div>
                <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 text-muted-foreground text-sm animate-fade-in animation-delay-500">
                  <p className="mb-2 text-muted-foreground">Based on your last 3 months of data:</p>
                  <p className="text-primary-foreground dark:text-foreground font-medium text-lg">You spent $156.97 on subscriptions</p>
                  <div className="mt-3 p-3 bg-background/10 dark:bg-background/20 rounded-lg border border-primary/10">
                    <p className="text-primary flex items-center gap-2">
                      <Sparkles className="w-4 h-4 animate-pulse" />
                      <span className="font-medium">Smart Insight:</span>
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      You have 3 unused subscriptions. Canceling them could save you <span className="text-primary font-semibold">$45/month</span>.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Who This Is For */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Perfect for <span className="bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">Everyone</span>
            </h2>
            <p className="text-lg text-muted-foreground">
              Whether you&apos;re just starting out or managing complex finances
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                title: 'Individuals',
                description: 'Track daily expenses, set budgets, and understand where your money goes each month.',
                icon: '👤',
                features: ['Daily expense tracking', 'Category insights', 'Monthly summaries'],
              },
              {
                title: 'Freelancers',
                description: 'Separate business and personal expenses, track income sources, and forecast earnings.',
                icon: '💼',
                features: ['Income tracking', 'Tax-friendly categories', 'Invoice reminders'],
              },
              {
                title: 'Families',
                description: 'Manage household budgets, track recurring bills, and plan for future expenses.',
                icon: '👨‍👩‍👧‍👦',
                features: ['Bill tracking', 'Budget planning', 'Expense forecasting'],
              },
            ].map((persona, index) => (
              <div
                key={persona.title}
                className="group bg-card rounded-2xl p-6 shadow-sm border hover:shadow-xl hover:-translate-y-2 transition-all duration-500"
                style={{ animationDelay: `${index * 150}ms` }}
              >
                <div className="text-4xl mb-4">{persona.icon}</div>
                <h3 className="text-xl font-semibold text-foreground mb-2">{persona.title}</h3>
                <p className="text-muted-foreground mb-4">{persona.description}</p>
                <ul className="space-y-2">
                  {persona.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="w-4 h-4 text-primary" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30 dark:bg-muted/10 relative overflow-hidden">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-6">
                Built with{' '}
                <span className="bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">Security in Mind</span>
              </h2>
              <p className="text-lg text-muted-foreground mb-8">
                Your data stays yours. We follow security best practices 
                and never share or sell your information.
              </p>
              <div className="grid sm:grid-cols-2 gap-6">
                {[
                  { icon: Shield, title: 'Password Hashing', desc: 'Secure bcrypt hashing for all passwords' },
                  { icon: Zap, title: 'HTTPS Only', desc: 'All connections are encrypted' },
                  { icon: CheckCircle2, title: 'Data Privacy', desc: 'Your data is never shared or sold' },
                  { icon: BarChart3, title: 'User Isolation', desc: 'Each user has isolated data access' },
                ].map((item) => (
                  <div key={item.title} className="flex gap-3 group hover:translate-x-1 transition-transform duration-300">
                    <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                      <item.icon className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <div className="font-medium text-foreground">{item.title}</div>
                      <div className="text-sm text-muted-foreground">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative flex items-center justify-center">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/20 rounded-3xl blur-3xl animate-pulse" />
              <div className="relative bg-card rounded-2xl p-8 shadow-xl border hover:scale-105 transition-transform duration-500">
                <div className="text-center">
                  <div className="w-24 h-24 bg-gradient-to-br from-primary to-primary/80 rounded-2xl flex items-center justify-center mx-auto mb-6 animate-float shadow-2xl shadow-primary/30">
                    <Shield className="w-12 h-12 text-primary-foreground" />
                  </div>
                  <h3 className="text-2xl font-bold text-foreground mb-2">Privacy First</h3>
                  <p className="text-muted-foreground">
                    Your financial data is stored securely and never shared with third parties.
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    {['🔒', '✅', '🛡️'].map((emoji, i) => (
                      <span key={i} className="text-2xl animate-bounce" style={{ animationDelay: `${i * 200}ms` }}>
                        {emoji}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        {/* Animated background */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-primary/10 rounded-full filter blur-3xl animate-pulse"></div>
        
        <div className="max-w-4xl mx-auto text-center relative">
          <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-6">
            Ready to Transform Your{' '}
            <span className="bg-gradient-to-r from-primary via-primary/80 to-primary/60 bg-clip-text text-transparent animate-gradient bg-300%">
              Finances?
            </span>
          </h2>
          <p className="text-lg text-muted-foreground mb-8">
            Start your journey to financial freedom today. Take control of your money with AI-powered insights.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg" className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 h-14 px-8 text-lg group hover:scale-105 hover:shadow-xl hover:shadow-primary/25 transition-all duration-300 animate-pulse-slow">
              <Link href="/signup" className="flex items-center gap-2">
                Get Started Free 
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </Button>
          </div>
          <p className="text-sm text-muted-foreground mt-4 flex items-center justify-center gap-4 flex-wrap">
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Free forever
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              No credit card required
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Cancel anytime
            </span>
          </p>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-muted/30 to-background">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">Simple, Transparent Pricing</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">Start free, upgrade when you need more. No hidden fees.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Free */}
            <div className="border rounded-2xl p-8 bg-card shadow-sm hover:shadow-md transition-shadow">
              <h3 className="font-bold text-xl mb-2">Free</h3>
              <p className="text-4xl font-bold mb-1">₹0<span className="text-base text-muted-foreground font-normal">/month</span></p>
              <p className="text-sm text-muted-foreground mb-6">Perfect for getting started</p>
              <ul className="space-y-3 text-sm mb-8">
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> 20 AI queries/month</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> 1-month forecast</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> 4 basic AI agents</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> 1 active challenge</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> Basic education</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> CSV export</li>
              </ul>
              <Link href="/signup">
                <Button variant="outline" className="w-full">Get Started Free</Button>
              </Link>
            </div>
            {/* Pro */}
            <div className="border-2 border-primary rounded-2xl p-8 bg-card shadow-lg relative">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-bold px-3 py-1 rounded-full">MOST POPULAR</span>
              <h3 className="font-bold text-xl mb-2">Pro</h3>
              <p className="text-4xl font-bold mb-1">₹750<span className="text-base text-muted-foreground font-normal">/month</span></p>
              <p className="text-sm text-muted-foreground mb-6">For serious money managers</p>
              <ul className="space-y-3 text-sm mb-8">
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> 200 AI queries/month</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> 6-month forecast</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> All 17 AI agents</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> 5 active challenges</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> Debt optimizer</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> Micro-savings</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> Full education + quizzes</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> CSV + PDF export</li>
              </ul>
              <Link href="/signup">
                <Button className="w-full bg-primary hover:bg-primary/90">Start Pro Trial</Button>
              </Link>
            </div>
            {/* Premium */}
            <div className="border rounded-2xl p-8 bg-card shadow-sm hover:shadow-md transition-shadow">
              <h3 className="font-bold text-xl mb-2">Premium</h3>
              <p className="text-4xl font-bold mb-1">₹1,500<span className="text-base text-muted-foreground font-normal">/month</span></p>
              <p className="text-sm text-muted-foreground mb-6">For families and power users</p>
              <ul className="space-y-3 text-sm mb-8">
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> Unlimited AI queries</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> 12-month forecast</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> All 17 AI agents + priority</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> Unlimited challenges</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> Family mode (up to 4)</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> Anomaly detection</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={16} className="text-primary flex-shrink-0" /> CSV + PDF + Tax pack</li>
              </ul>
              <Link href="/signup">
                <Button variant="outline" className="w-full">Start Premium Trial</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Privacy Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-background">
        <div className="max-w-4xl mx-auto text-center">
          <Shield className="w-12 h-12 text-primary mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-foreground mb-4">Your Data, Your Control</h2>
          <p className="text-lg text-muted-foreground mb-8">We take your financial privacy seriously.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-left">
            <div className="p-6 rounded-xl bg-muted/30">
              <h3 className="font-semibold mb-2">Bank-Level Encryption</h3>
              <p className="text-sm text-muted-foreground">All data is encrypted at rest and in transit using AES-256 and TLS 1.3.</p>
            </div>
            <div className="p-6 rounded-xl bg-muted/30">
              <h3 className="font-semibold mb-2">No Data Selling</h3>
              <p className="text-sm text-muted-foreground">We never sell, share, or monetize your financial data. Period.</p>
            </div>
            <div className="p-6 rounded-xl bg-muted/30">
              <h3 className="font-semibold mb-2">Privacy-First Mode</h3>
              <p className="text-sm text-muted-foreground">Enable privacy mode to mask amounts and reduce AI data logging.</p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30 dark:bg-muted/10">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-bold text-foreground text-center mb-12">Frequently Asked Questions</h2>
          <div className="space-y-4">
            {[
              { q: 'Is my financial data safe?', a: 'Absolutely. We use bank-level encryption, never sell your data, and all AI processing happens on secured servers. You can enable Privacy Mode for additional protection.' },
              { q: 'Can I use it for free?', a: 'Yes! The free plan includes 20 AI queries/month, basic budgeting, and transaction tracking. No credit card required.' },
              { q: 'How does the AI assistant work?', a: 'Our multi-agent AI system uses 17 specialized agents — each an expert in a specific area like spending analysis, forecasting, debt optimization, and more. Ask naturally, get smart answers.' },
              { q: 'Can my family use it together?', a: 'Premium plans support family mode with up to 4 members. Share budgets and goals while keeping individual transactions private.' },
              { q: 'Do you connect to my bank?', a: 'Currently, you manually log transactions (which research shows builds better financial habits). Bank connectivity is on our roadmap.' },
              { q: 'Can I cancel anytime?', a: 'Yes, cancel anytime with no fees. Your data remains accessible and exportable.' },
            ].map((faq, i) => (
              <details key={i} className="group bg-card rounded-xl border p-4">
                <summary className="font-semibold cursor-pointer list-none flex items-center justify-between">
                  {faq.q}
                  <span className="text-muted-foreground group-open:rotate-45 transition-transform text-xl">+</span>
                </summary>
                <p className="mt-3 text-muted-foreground text-sm leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 border-t bg-background">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2 group cursor-pointer">
              <div className="w-8 h-8 bg-gradient-to-br from-primary to-primary/80 rounded-lg flex items-center justify-center transform group-hover:rotate-12 transition-transform duration-300">
                <Wallet className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-bold text-xl bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
                MoneyTracker
              </span>
            </div>
            <div className="flex gap-8 text-sm text-muted-foreground">
              <Link href="#" className="hover:text-primary transition-colors">Privacy Policy</Link>
              <Link href="#" className="hover:text-primary transition-colors">Terms of Service</Link>
              <Link href="#" className="hover:text-primary transition-colors">Contact</Link>
            </div>
            <div className="text-sm text-muted-foreground">
              © 2024 MoneyTracker. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
