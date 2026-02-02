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
    <span className="text-emerald-400">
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
          <Icon className="w-8 h-8 sm:w-12 sm:h-12 text-emerald-500" />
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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 overflow-x-hidden">
      {/* Animated background gradient */}
      <div 
        className="fixed inset-0 opacity-30 pointer-events-none transition-all duration-1000"
        style={{
          background: `radial-gradient(600px circle at ${mousePosition.x}px ${mousePosition.y}px, rgba(16, 185, 129, 0.15), transparent 40%)`,
        }}
      />

      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2 group cursor-pointer">
              <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center transform group-hover:rotate-12 transition-transform duration-300">
                <Wallet className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-xl bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
                MoneyTracker
              </span>
            </div>
            <div className="flex items-center gap-4">
              {loading ? (
                <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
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
                  <Button asChild className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 hover:scale-105 hover:shadow-lg hover:shadow-emerald-500/25 transition-all duration-300">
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
            <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-2 rounded-full text-sm font-medium mb-6 animate-bounce-slow">
              <Sparkles className="w-4 h-4 animate-pulse" />
              AI-Powered Finance Management
              <span className="flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            </div>
            
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-slate-900 mb-6">
              Take Control of Your{' '}
              <span className="relative">
                <span className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 bg-clip-text text-transparent animate-gradient bg-300%">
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
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#14b8a6" />
                    </linearGradient>
                  </defs>
                </svg>
              </span>
            </h1>
            
            <p className={`text-xl text-slate-600 mb-8 max-w-2xl mx-auto transition-all duration-1000 delay-300 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
              Track expenses, predict spending, and get personalized AI insights to optimize 
              your finances. Join thousands who&apos;ve transformed their financial lives.
            </p>
            
            <div className={`flex flex-col sm:flex-row gap-4 justify-center transition-all duration-1000 delay-500 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
              <Button asChild size="lg" className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 h-14 px-8 text-lg group hover:scale-105 hover:shadow-xl hover:shadow-emerald-500/25 transition-all duration-300">
                <Link href="/signup" className="flex items-center gap-2">
                  Start Free Trial 
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-14 px-8 text-lg hover:scale-105 hover:bg-slate-50 transition-all duration-300 group">
                <Link href="/login" className="flex items-center gap-2">
                  <span className="relative flex h-3 w-3 mr-1">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                  </span>
                  View Live Demo
                </Link>
              </Button>
            </div>
            
            <p className="text-sm text-slate-500 mt-4 flex items-center justify-center gap-4">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                No credit card required
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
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
                className="flex items-center gap-2 bg-white/80 backdrop-blur px-4 py-2 rounded-full border border-slate-200 shadow-sm hover:shadow-md hover:scale-105 transition-all duration-300"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <badge.icon className="w-4 h-4 text-emerald-500" />
                <span className="text-sm font-medium text-slate-700">{badge.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-50 relative overflow-hidden">
        {/* Animated background shapes */}
        <div className="absolute top-0 left-0 w-72 h-72 bg-emerald-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
        <div className="absolute top-0 right-0 w-72 h-72 bg-teal-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>
        <div className="absolute bottom-0 left-1/2 w-72 h-72 bg-cyan-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000"></div>
        
        <div className="max-w-7xl mx-auto relative">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              Everything You Need to{' '}
              <span className="bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">
                Manage Money
              </span>
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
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
                color: 'from-emerald-500 to-emerald-600',
                delay: 500,
              },
            ].map((feature, index) => (
              <div
                key={feature.title}
                className="group bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-2xl hover:shadow-emerald-500/10 hover:-translate-y-2 transition-all duration-500 cursor-pointer"
                style={{ animationDelay: `${feature.delay}ms` }}
              >
                <div className={`w-14 h-14 bg-gradient-to-br ${feature.color} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 shadow-lg`}>
                  <feature.icon className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2 group-hover:text-emerald-600 transition-colors">
                  {feature.title}
                </h3>
                <p className="text-slate-600">{feature.description}</p>
                <div className="mt-4 flex items-center text-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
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
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              Get Started in{' '}
              <span className="relative inline-block">
                <span className="bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">Minutes</span>
                <Sparkles className="absolute -top-1 -right-6 w-5 h-5 text-yellow-400 animate-pulse" />
              </span>
            </h2>
            <p className="text-lg text-slate-600">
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
                  <div className="hidden md:block absolute top-12 left-full w-full h-0.5 bg-gradient-to-r from-emerald-300 to-transparent -translate-x-8">
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                  </div>
                )}
                <div className="relative">
                  <div className="text-6xl font-bold text-emerald-100 group-hover:text-emerald-200 transition-colors duration-300">
                    {item.step}
                  </div>
                  <div className="absolute top-4 left-16 w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:rotate-6 transition-all duration-300">
                    <item.icon className="w-6 h-6 text-white" />
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mt-4 mb-2">{item.title}</h3>
                <p className="text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Assistant Highlight */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 relative overflow-hidden">
        {/* Animated grid background */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(16,185,129,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(16,185,129,0.03)_1px,transparent_1px)] bg-[size:50px_50px] [mask-image:radial-gradient(ellipse_80%_50%_at_50%_50%,#000_70%,transparent_100%)]"></div>
        
        {/* Glowing orbs */}
        <div className="absolute top-20 left-20 w-32 h-32 bg-emerald-500 rounded-full filter blur-3xl opacity-20 animate-pulse"></div>
        <div className="absolute bottom-20 right-20 w-40 h-40 bg-teal-500 rounded-full filter blur-3xl opacity-20 animate-pulse animation-delay-2000"></div>
        
        <div className="max-w-7xl mx-auto relative">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-emerald-500/10 text-emerald-400 px-4 py-2 rounded-full text-sm font-medium mb-6 border border-emerald-500/20">
                <Bot className="w-4 h-4 animate-bounce" />
                Powered by AI
                <span className="flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                </span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-white mb-6">
                Your Personal Finance{' '}
                <span className="bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
                  AI Assistant
                </span>
              </h2>
              <p className="text-lg text-slate-300 mb-8">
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
                  <li key={question} className="flex items-center gap-3 text-slate-300 group hover:text-white transition-colors">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 group-hover:scale-110 transition-transform" />
                    <span>&quot;{question}&quot;</span>
                  </li>
                ))}
              </ul>
            </div>
            
            {/* Interactive Chat Demo */}
            <div className="bg-slate-800/50 backdrop-blur rounded-2xl p-6 border border-slate-700 shadow-2xl">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-full flex items-center justify-center animate-pulse">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="font-medium text-white">AI Assistant</div>
                  <div className="text-sm text-emerald-400 flex items-center gap-1">
                    <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></span>
                    Online - Ready to help
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="bg-slate-700/50 rounded-lg p-3 text-slate-300 text-sm animate-fade-in">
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
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4 text-slate-300 text-sm animate-fade-in animation-delay-500">
                  <p className="mb-2 text-slate-400">Based on your last 3 months of data:</p>
                  <p className="text-white font-medium text-lg">You spent $156.97 on subscriptions</p>
                  <div className="mt-3 p-3 bg-slate-800/50 rounded-lg border border-emerald-500/10">
                    <p className="text-emerald-400 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 animate-pulse" />
                      <span className="font-medium">Smart Insight:</span>
                    </p>
                    <p className="mt-1 text-slate-300">
                      You have 3 unused subscriptions. Canceling them could save you <span className="text-emerald-400 font-semibold">$45/month</span>.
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
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              Perfect for <span className="bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">Everyone</span>
            </h2>
            <p className="text-lg text-slate-600">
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
                className="group bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-xl hover:-translate-y-2 transition-all duration-500"
                style={{ animationDelay: `${index * 150}ms` }}
              >
                <div className="text-4xl mb-4">{persona.icon}</div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">{persona.title}</h3>
                <p className="text-slate-600 mb-4">{persona.description}</p>
                <ul className="space-y-2">
                  {persona.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-slate-500">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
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
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-slate-50 relative overflow-hidden">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-6">
                Built with{' '}
                <span className="bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">Security in Mind</span>
              </h2>
              <p className="text-lg text-slate-600 mb-8">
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
                    <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-200 group-hover:scale-110 transition-all duration-300">
                      <item.icon className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <div className="font-medium text-slate-900">{item.title}</div>
                      <div className="text-sm text-slate-500">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative flex items-center justify-center">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/20 to-teal-600/20 rounded-3xl blur-3xl animate-pulse" />
              <div className="relative bg-white rounded-2xl p-8 shadow-xl border border-slate-100 hover:scale-105 transition-transform duration-500">
                <div className="text-center">
                  <div className="w-24 h-24 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center mx-auto mb-6 animate-float shadow-2xl shadow-emerald-500/30">
                    <Shield className="w-12 h-12 text-white" />
                  </div>
                  <h3 className="text-2xl font-bold text-slate-900 mb-2">Privacy First</h3>
                  <p className="text-slate-600">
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
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/5 via-transparent to-teal-500/5"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-500/10 rounded-full filter blur-3xl animate-pulse"></div>
        
        <div className="max-w-4xl mx-auto text-center relative">
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-6">
            Ready to Transform Your{' '}
            <span className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 bg-clip-text text-transparent animate-gradient bg-300%">
              Finances?
            </span>
          </h2>
          <p className="text-lg text-slate-600 mb-8">
            Start your journey to financial freedom today. Take control of your money with AI-powered insights.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg" className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 h-14 px-8 text-lg group hover:scale-105 hover:shadow-xl hover:shadow-emerald-500/25 transition-all duration-300 animate-pulse-slow">
              <Link href="/signup" className="flex items-center gap-2">
                Get Started Free 
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </Button>
          </div>
          <p className="text-sm text-slate-500 mt-4 flex items-center justify-center gap-4 flex-wrap">
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Free forever
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              No credit card required
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Cancel anytime
            </span>
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 border-t bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2 group cursor-pointer">
              <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center transform group-hover:rotate-12 transition-transform duration-300">
                <Wallet className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-xl bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
                MoneyTracker
              </span>
            </div>
            <div className="flex gap-8 text-sm text-slate-600">
              <Link href="#" className="hover:text-emerald-600 transition-colors">Privacy Policy</Link>
              <Link href="#" className="hover:text-emerald-600 transition-colors">Terms of Service</Link>
              <Link href="#" className="hover:text-emerald-600 transition-colors">Contact</Link>
            </div>
            <div className="text-sm text-slate-500">
              © 2024 MoneyTracker. All rights reserved.
            </div>
          </div>
        </div>
      </footer>

      {/* Custom CSS for animations */}
      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(5deg); }
        }
        @keyframes blob {
          0%, 100% { transform: translate(0px, 0px) scale(1); }
          33% { transform: translate(30px, -50px) scale(1.1); }
          66% { transform: translate(-20px, 20px) scale(0.9); }
        }
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes draw {
          0% { stroke-dasharray: 0 200; }
          100% { stroke-dasharray: 200 0; }
        }
        .animate-float {
          animation: float 6s ease-in-out infinite;
        }
        .animate-blob {
          animation: blob 7s infinite;
        }
        .animate-gradient {
          animation: gradient 3s ease infinite;
        }
        .animate-draw {
          animation: draw 1.5s ease forwards;
        }
        .animate-bounce-slow {
          animation: bounce 3s infinite;
        }
        .animate-pulse-slow {
          animation: pulse 3s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
        .animation-delay-4000 {
          animation-delay: 4s;
        }
        .animation-delay-500 {
          animation-delay: 0.5s;
        }
        .bg-300\% {
          background-size: 300% 300%;
        }
        .animate-fade-in {
          animation: fadeIn 0.5s ease forwards;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
