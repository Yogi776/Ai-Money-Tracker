'use client';

import { useState, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, EducationModule } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import {
  CheckCircle,
  Trophy,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  BookOpen,
  Play,
  Award,
  Lightbulb,
  ArrowRight,
  GraduationCap,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

// ─── Constants ──────────────────────────────────────────────────

const CATEGORIES = ['budgeting', 'investing', 'debt', 'savings', 'taxes'] as const;

const CATEGORY_META: Record<string, { icon: string; label: string; color: string; bg: string; border: string; ring: string }> = {
  budgeting: { icon: '💰', label: 'Budgeting', color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/20', border: 'border-l-amber-500', ring: 'hsl(38, 92%, 50%)' },
  investing: { icon: '📈', label: 'Investing', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20', border: 'border-l-emerald-500', ring: 'hsl(142, 71%, 45%)' },
  debt:      { icon: '💳', label: 'Debt',      color: 'text-rose-600 dark:text-rose-400',    bg: 'bg-rose-50 dark:bg-rose-900/20',    border: 'border-l-rose-500',    ring: 'hsl(0, 84%, 60%)' },
  savings:   { icon: '🏦', label: 'Savings',   color: 'text-blue-600 dark:text-blue-400',    bg: 'bg-blue-50 dark:bg-blue-900/20',    border: 'border-l-blue-500',    ring: 'hsl(217, 91%, 60%)' },
  taxes:     { icon: '📋', label: 'Taxes',     color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-50 dark:bg-violet-900/20', border: 'border-l-violet-500', ring: 'hsl(263, 70%, 50%)' },
};

const DIFFICULTY_COLORS: Record<string, string> = {
  beginner: 'bg-success/10 text-success',
  intermediate: 'bg-info/10 text-info',
  advanced: 'bg-primary/10 text-primary',
};

const DIFFICULTY_ORDER: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };

function estimateReadTime(mod: EducationModule): number {
  return mod.content.sections.length * 2 + (mod.content.quiz.length > 0 ? 1 : 0);
}

// ─── Main Component ─────────────────────────────────────────────

export default function LearnPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedModule, setSelectedModule] = useState<EducationModule | null>(null);
  const [quizMode, setQuizMode] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(CATEGORIES));
  const [activeSection, setActiveSection] = useState(0);

  // ─── Data fetching ──────────────────────────────────────────

  const { data: allModulesData, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.education.modules(),
    queryFn: () => api.getEducationModules(),
  });

  const { data: progressData } = useQuery({
    queryKey: queryKeys.education.progress(),
    queryFn: () => api.getEducationProgress(),
  });

  const completeMutation = useMutation({
    mutationFn: (params: { moduleId: string; completed: boolean; score?: number }) =>
      api.updateEducationProgress(params.moduleId, { completed: params.completed, score: params.score }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.education.all });
      toast({ title: 'Lesson completed!', variant: 'success' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to save progress', variant: 'destructive' });
    },
  });

  // ─── Derived data ───────────────────────────────────────────

  const allModules = allModulesData?.modules || [];
  const progress = progressData?.progress || [];
  const summary = progressData?.summary;
  const completedModuleIds = new Set(progress.filter(p => p.completed).map(p => p.moduleId));

  const modulesByCategory = useMemo(() => {
    const map: Record<string, EducationModule[]> = {};
    for (const cat of CATEGORIES) map[cat] = [];
    for (const mod of allModules) {
      if (!map[mod.category]) map[mod.category] = [];
      map[mod.category].push(mod);
    }
    // Sort each category by difficulty
    for (const cat of Object.keys(map)) {
      map[cat].sort((a, b) => (DIFFICULTY_ORDER[a.difficulty] ?? 0) - (DIFFICULTY_ORDER[b.difficulty] ?? 0));
    }
    return map;
  }, [allModules]);

  const categoryProgress = useMemo(() => {
    const result: Record<string, { total: number; completed: number }> = {};
    for (const cat of CATEGORIES) {
      const mods = modulesByCategory[cat] || [];
      result[cat] = {
        total: mods.length,
        completed: mods.filter(m => completedModuleIds.has(m.id)).length,
      };
    }
    return result;
  }, [modulesByCategory, completedModuleIds]);

  const filteredCategories = categoryFilter
    ? CATEGORIES.filter(c => c === categoryFilter)
    : CATEGORIES;

  const nextIncompleteModule = useMemo(() => {
    for (const cat of CATEGORIES) {
      for (const mod of modulesByCategory[cat] || []) {
        if (!completedModuleIds.has(mod.id)) return mod;
      }
    }
    return null;
  }, [modulesByCategory, completedModuleIds]);

  // Find next module after a given one
  const getNextModule = (currentMod: EducationModule): EducationModule | null => {
    const catMods = modulesByCategory[currentMod.category] || [];
    const idx = catMods.findIndex(m => m.id === currentMod.id);
    // Next in same category
    for (let i = idx + 1; i < catMods.length; i++) {
      if (!completedModuleIds.has(catMods[i].id)) return catMods[i];
    }
    // Next in any category
    for (const cat of CATEGORIES) {
      if (cat === currentMod.category) continue;
      for (const mod of modulesByCategory[cat] || []) {
        if (!completedModuleIds.has(mod.id)) return mod;
      }
    }
    return null;
  };

  // ─── Handlers ───────────────────────────────────────────────

  const goBack = () => {
    setSelectedModule(null);
    setQuizMode(false);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setActiveSection(0);
  };

  const handleQuizSubmit = () => {
    if (!selectedModule) return;
    const quiz = selectedModule.content.quiz;
    let correct = 0;
    quiz.forEach((q, i) => { if (quizAnswers[i] === q.correct) correct++; });
    const score = Math.round((correct / quiz.length) * 100);
    completeMutation.mutate({ moduleId: selectedModule.id, completed: true, score });
    setQuizSubmitted(true);
  };

  const handleMarkComplete = () => {
    if (!selectedModule) return;
    completeMutation.mutate({ moduleId: selectedModule.id, completed: true });
  };

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat); else next.add(cat);
      return next;
    });
  };

  const openModule = (mod: EducationModule) => {
    setSelectedModule(mod);
    setQuizMode(false);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setActiveSection(0);
  };

  // ─── Module Detail View ─────────────────────────────────────

  if (selectedModule) {
    return (
      <ModuleDetailView
        module={selectedModule}
        allModules={allModules}
        completedModuleIds={completedModuleIds}
        quizMode={quizMode}
        setQuizMode={setQuizMode}
        quizAnswers={quizAnswers}
        setQuizAnswers={setQuizAnswers}
        quizSubmitted={quizSubmitted}
        handleQuizSubmit={handleQuizSubmit}
        handleMarkComplete={handleMarkComplete}
        completeMutation={completeMutation}
        goBack={goBack}
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        getNextModule={getNextModule}
        openModule={openModule}
      />
    );
  }

  // ─── Module List View ───────────────────────────────────────

  if (isLoading) return <PageSpinner />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-1">
          <GraduationCap className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Financial Education</h1>
        </div>
        <p className="text-muted-foreground">Master your money with bite-sized lessons, quizzes, and 2026-ready financial knowledge</p>
      </div>

      {/* ── Hero Progress Section ── */}
      {summary && (
        <div className="rounded-xl border bg-card p-6">
          <div className="flex flex-col md:flex-row items-center gap-6">
            {/* Circular Progress Ring */}
            <div className="relative shrink-0">
              <ProgressRing
                percentage={summary.completionPercentage}
                size={130}
                strokeWidth={10}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold">{summary.completionPercentage}%</span>
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Complete</span>
              </div>
            </div>

            {/* Stats + Per-category bars */}
            <div className="flex-1 w-full space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Modules Completed</p>
                  <p className="text-xl font-bold">{summary.completed} of {summary.totalModules}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Average Quiz Score</p>
                  <p className="text-xl font-bold">{summary.averageScore}%</p>
                </div>
              </div>

              {/* Per-category progress */}
              <div className="space-y-2">
                {CATEGORIES.map(cat => {
                  const cp = categoryProgress[cat];
                  if (!cp || cp.total === 0) return null;
                  const pct = Math.round((cp.completed / cp.total) * 100);
                  const meta = CATEGORY_META[cat];
                  return (
                    <div key={cat} className="flex items-center gap-3">
                      <span className="text-sm w-20 truncate">{meta.icon} {meta.label}</span>
                      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: meta.ring }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground w-10 text-right">{cp.completed}/{cp.total}</span>
                    </div>
                  );
                })}
              </div>

              {/* Continue Learning CTA */}
              {nextIncompleteModule && (
                <Button onClick={() => openModule(nextIncompleteModule)} className="w-full md:w-auto">
                  <Play className="h-4 w-4 mr-2" />
                  Continue: {nextIncompleteModule.title}
                </Button>
              )}
              {!nextIncompleteModule && summary.completed > 0 && (
                <div className="flex items-center gap-2 text-success text-sm font-medium">
                  <Award className="h-4 w-4" />
                  All modules completed! You&apos;re a financial education champion.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Category Filter Pills ── */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setCategoryFilter('')}
          className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
            categoryFilter === ''
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'bg-muted text-muted-foreground hover:bg-accent'
          }`}
        >
          All
          <span className="ml-1.5 text-xs opacity-70">{allModules.length}</span>
        </button>
        {CATEGORIES.map(cat => {
          const meta = CATEGORY_META[cat];
          const cp = categoryProgress[cat];
          const count = cp?.total || 0;
          if (count === 0) return null;
          return (
            <button
              key={cat}
              onClick={() => setCategoryFilter(categoryFilter === cat ? '' : cat)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                categoryFilter === cat
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-muted text-muted-foreground hover:bg-accent'
              }`}
            >
              {meta.icon} {meta.label}
              <span className="ml-1.5 text-xs opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {/* ── Grouped Module List ── */}
      <div className="space-y-6">
        {filteredCategories.map(cat => {
          const mods = modulesByCategory[cat] || [];
          if (mods.length === 0) return null;
          const meta = CATEGORY_META[cat];
          const cp = categoryProgress[cat];
          const isExpanded = expandedCategories.has(cat);

          return (
            <div key={cat} className="rounded-xl border overflow-hidden">
              {/* Category header */}
              <button
                onClick={() => toggleCategory(cat)}
                className={`w-full flex items-center justify-between px-5 py-4 ${meta.bg} hover:opacity-90 transition-opacity`}
                aria-expanded={isExpanded}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{meta.icon}</span>
                  <div className="text-left">
                    <h2 className="text-lg font-semibold">{meta.label}</h2>
                    <p className="text-xs text-muted-foreground">
                      {mods.length} module{mods.length !== 1 ? 's' : ''} &middot; {cp.completed}/{cp.total} completed
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {/* Mini progress */}
                  <div className="hidden sm:flex items-center gap-2">
                    <div className="w-24 h-1.5 rounded-full bg-background/50 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${cp.total > 0 ? (cp.completed / cp.total) * 100 : 0}%`, backgroundColor: meta.ring }}
                      />
                    </div>
                  </div>
                  <ChevronDown className={`h-5 w-5 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                </div>
              </button>

              {/* Module list */}
              {isExpanded && (
                <div className="divide-y">
                  {mods.map((mod, idx) => {
                    const isCompleted = completedModuleIds.has(mod.id);
                    const readTime = estimateReadTime(mod);
                    return (
                      <button
                        key={mod.id}
                        onClick={() => openModule(mod)}
                        className={`w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-accent/50 transition-colors group border-l-4 ${meta.border}`}
                      >
                        {/* Step number / check */}
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-sm font-bold ${
                          isCompleted
                            ? 'bg-success/10 text-success'
                            : 'bg-muted text-muted-foreground'
                        }`}>
                          {isCompleted ? <CheckCircle2 className="h-5 w-5" /> : idx + 1}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <h3 className={`font-semibold text-sm group-hover:text-primary transition-colors ${isCompleted ? 'text-muted-foreground line-through decoration-success/30' : ''}`}>
                            {mod.title}
                          </h3>
                          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{mod.description}</p>
                          <div className="flex items-center gap-3 mt-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${DIFFICULTY_COLORS[mod.difficulty] || ''}`}>
                              {mod.difficulty}
                            </span>
                            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Clock className="h-3 w-3" /> {readTime} min
                            </span>
                            {mod.content.quiz.length > 0 && (
                              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                <Trophy className="h-3 w-3" /> Quiz
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Arrow */}
                        <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Empty state for filtered view */}
        {filteredCategories.every(cat => (modulesByCategory[cat] || []).length === 0) && (
          <div className="text-center py-12">
            <BookOpen className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">No modules found for this category</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Progress Ring SVG ──────────────────────────────────────────

function ProgressRing({ percentage, size, strokeWidth }: { percentage: number; size: number; strokeWidth: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="hsl(var(--muted))"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="hsl(var(--primary))"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        className="transition-all duration-700"
      />
    </svg>
  );
}

// ─── Module Detail View ─────────────────────────────────────────

function ModuleDetailView({
  module: mod,
  allModules,
  completedModuleIds,
  quizMode,
  setQuizMode,
  quizAnswers,
  setQuizAnswers,
  quizSubmitted,
  handleQuizSubmit,
  handleMarkComplete,
  completeMutation,
  goBack,
  activeSection,
  setActiveSection,
  getNextModule,
  openModule,
}: {
  module: EducationModule;
  allModules: EducationModule[];
  completedModuleIds: Set<string>;
  quizMode: boolean;
  setQuizMode: (v: boolean) => void;
  quizAnswers: Record<number, number>;
  setQuizAnswers: (v: Record<number, number>) => void;
  quizSubmitted: boolean;
  handleQuizSubmit: () => void;
  handleMarkComplete: () => void;
  completeMutation: { isPending: boolean };
  goBack: () => void;
  activeSection: number;
  setActiveSection: (v: number) => void;
  getNextModule: (mod: EducationModule) => EducationModule | null;
  openModule: (mod: EducationModule) => void;
}) {
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sections = mod.content.sections;
  const quiz = mod.content.quiz;
  const meta = CATEGORY_META[mod.category] || CATEGORY_META.budgeting;
  const isCompleted = completedModuleIds.has(mod.id);
  const nextMod = getNextModule(mod);

  let quizScore = 0;
  if (quizSubmitted) {
    quiz.forEach((q, i) => { if (quizAnswers[i] === q.correct) quizScore++; });
  }

  // Scroll to section
  const scrollToSection = (idx: number) => {
    setActiveSection(idx);
    sectionRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Sticky progress header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b -mx-4 px-4 md:-mx-6 md:px-6 py-3 mb-6">
        <div className="flex items-center justify-between">
          <button onClick={goBack} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm">
            <ArrowLeft size={16} /> Back
          </button>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {!quizMode && (
              <>
                <span>Section {activeSection + 1} of {sections.length}</span>
                <div className="flex gap-1">
                  {sections.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => scrollToSection(i)}
                      className={`w-2 h-2 rounded-full transition-all ${
                        i === activeSection ? 'bg-primary w-4' : i < activeSection ? 'bg-primary/40' : 'bg-muted-foreground/20'
                      }`}
                      aria-label={`Go to section ${i + 1}`}
                    />
                  ))}
                </div>
              </>
            )}
            {quizMode && !quizSubmitted && (
              <span>Quiz &middot; {Object.keys(quizAnswers).length}/{quiz.length} answered</span>
            )}
          </div>
          {isCompleted && (
            <span className="flex items-center gap-1 text-xs text-success font-medium">
              <CheckCircle className="h-3.5 w-3.5" /> Completed
            </span>
          )}
          {!isCompleted && <div />}
        </div>

        {/* Progress bar */}
        {!quizMode && (
          <div className="flex gap-1 mt-2">
            {sections.map((_, i) => (
              <div key={i} className="flex-1 h-1 rounded-full overflow-hidden bg-muted">
                <div className={`h-full rounded-full transition-all duration-300 ${i <= activeSection ? 'bg-primary' : ''}`} style={{ width: i <= activeSection ? '100%' : '0%' }} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Module header */}
      <div className={`rounded-xl p-6 mb-6 ${meta.bg}`}>
        <div className="flex items-center gap-3 mb-2">
          <span className="text-3xl">{meta.icon}</span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{mod.title}</h1>
            <div className="flex items-center gap-3 mt-1">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${DIFFICULTY_COLORS[mod.difficulty] || ''}`}>
                {mod.difficulty}
              </span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" /> {estimateReadTime(mod)} min read
              </span>
              {quiz.length > 0 && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Trophy className="h-3.5 w-3.5" /> {quiz.length} questions
                </span>
              )}
            </div>
          </div>
        </div>
        <p className="text-sm text-muted-foreground mt-2">{mod.description}</p>
      </div>

      {!quizMode ? (
        <div className="space-y-0">
          {/* Section navigation (desktop sidebar) */}
          <div className="flex gap-6">
            {/* Left: Section stepper (desktop) */}
            <div className="hidden lg:block w-48 shrink-0">
              <div className="sticky top-28 space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Sections</p>
                {sections.map((section, i) => (
                  <button
                    key={i}
                    onClick={() => scrollToSection(i)}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                      i === activeSection ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                    }`}
                  >
                    {i <= activeSection ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">{section.title}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Content */}
            <div className="flex-1 space-y-6 min-w-0">
              {sections.map((section, i) => (
                <div
                  key={i}
                  ref={el => { sectionRefs.current[i] = el; }}
                  className="scroll-mt-24"
                  onClick={() => setActiveSection(i)}
                >
                  <Card className={`transition-all ${i === activeSection ? 'ring-2 ring-primary/20 shadow-sm' : ''}`}>
                    <CardContent className="pt-6 pb-5">
                      <div className="flex items-center gap-3 mb-3">
                        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                          i <= activeSection ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                        }`}>
                          {i + 1}
                        </span>
                        <h3 className="font-semibold text-lg">{section.title}</h3>
                      </div>
                      <RichText text={section.text} className="pl-10" />

                      {/* Key takeaway callout */}
                      <div className="mt-4 ml-10 flex items-start gap-2 px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-900/10 border border-amber-200/50 dark:border-amber-800/30">
                        <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div className="text-xs text-amber-800 dark:text-amber-300">
                          <span className="font-semibold">Key takeaway:</span>{' '}
                          <RichText text={section.text.split('.')[0] + '.'} className="inline" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ))}

              {/* Bottom actions */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-4 pb-2">
                {quiz.length > 0 && (
                  <Button size="lg" onClick={() => setQuizMode(true)} className="w-full sm:w-auto">
                    <Trophy className="h-4 w-4 mr-2" /> Take the Quiz ({quiz.length} questions)
                  </Button>
                )}
                {!isCompleted && (
                  <Button
                    size="lg"
                    variant={quiz.length > 0 ? 'outline' : 'default'}
                    onClick={handleMarkComplete}
                    disabled={completeMutation.isPending}
                    className="w-full sm:w-auto"
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    {completeMutation.isPending ? 'Saving...' : 'Mark as Complete'}
                  </Button>
                )}
                {isCompleted && quiz.length === 0 && (
                  <div className="flex items-center gap-2 text-success text-sm font-medium">
                    <CheckCircle className="h-4 w-4" /> You&apos;ve completed this lesson
                  </div>
                )}
              </div>

              {/* Next module suggestion */}
              {(isCompleted || quiz.length === 0) && nextMod && (
                <NextModuleCard mod={nextMod} onOpen={openModule} />
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Quiz Mode */
        <QuizView
          quiz={quiz}
          quizAnswers={quizAnswers}
          setQuizAnswers={setQuizAnswers}
          quizSubmitted={quizSubmitted}
          handleQuizSubmit={handleQuizSubmit}
          quizScore={quizScore}
          goBack={goBack}
          nextMod={nextMod}
          openModule={openModule}
          mod={mod}
        />
      )}
    </div>
  );
}

// ─── Quiz View ──────────────────────────────────────────────────

function QuizView({
  quiz,
  quizAnswers,
  setQuizAnswers,
  quizSubmitted,
  handleQuizSubmit,
  quizScore,
  goBack,
  nextMod,
  openModule,
  mod,
}: {
  quiz: EducationModule['content']['quiz'];
  quizAnswers: Record<number, number>;
  setQuizAnswers: (v: Record<number, number>) => void;
  quizSubmitted: boolean;
  handleQuizSubmit: () => void;
  quizScore: number;
  goBack: () => void;
  nextMod: EducationModule | null;
  openModule: (mod: EducationModule) => void;
  mod: EducationModule;
}) {
  const scorePct = quiz.length > 0 ? Math.round((quizScore / quiz.length) * 100) : 0;

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {quiz.map((q, qIdx) => (
        <Card key={qIdx} className={`transition-all ${
          quizSubmitted
            ? quizAnswers[qIdx] === q.correct ? 'border-success bg-success/5' : 'border-destructive bg-destructive/5'
            : ''
        }`}>
          <CardContent className="pt-6">
            <p className="font-medium mb-4">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Question {qIdx + 1} of {quiz.length}</span>
              <br />
              {q.question}
            </p>
            <div className="space-y-2">
              {q.options.map((opt, oIdx) => (
                <button
                  key={oIdx}
                  onClick={() => !quizSubmitted && setQuizAnswers({ ...quizAnswers, [qIdx]: oIdx })}
                  className={`w-full text-left px-4 py-3 rounded-lg border transition-all text-sm ${
                    quizSubmitted && oIdx === q.correct
                      ? 'bg-success/10 border-success text-success font-medium'
                      : quizSubmitted && quizAnswers[qIdx] === oIdx && oIdx !== q.correct
                      ? 'bg-destructive/10 border-destructive text-destructive'
                      : quizAnswers[qIdx] === oIdx
                      ? 'bg-primary/10 border-primary'
                      : 'hover:bg-accent'
                  }`}
                  disabled={quizSubmitted}
                >
                  <span className="font-medium mr-2">{String.fromCharCode(65 + oIdx)})</span> {opt}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}

      {!quizSubmitted ? (
        <Button
          size="lg"
          className="w-full"
          onClick={handleQuizSubmit}
          disabled={Object.keys(quizAnswers).length < quiz.length}
        >
          Submit Answers ({Object.keys(quizAnswers).length}/{quiz.length})
        </Button>
      ) : (
        <div className="space-y-4">
          {/* Score card */}
          <Card className={`${scorePct >= 70 ? 'bg-success/5 border-success/20' : 'bg-primary/5'}`}>
            <CardContent className="py-8 text-center">
              <div className="relative inline-block mb-4">
                <ProgressRing percentage={scorePct} size={100} strokeWidth={8} />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold">{scorePct}%</span>
                </div>
              </div>
              <h3 className="text-xl font-bold">
                {scorePct >= 90 ? 'Excellent!' : scorePct >= 70 ? 'Great job!' : scorePct >= 50 ? 'Good effort!' : 'Keep learning!'}
              </h3>
              <p className="text-muted-foreground mt-1">
                You got {quizScore} out of {quiz.length} questions correct
              </p>

              {/* Motivational badge */}
              <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 rounded-full">
                <Award className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span className="text-sm font-medium text-amber-800 dark:text-amber-300">
                  {CATEGORY_META[mod.category]?.label || mod.category} {mod.difficulty === 'beginner' ? 'Beginner' : mod.difficulty === 'intermediate' ? 'Learner' : 'Expert'}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Next module suggestion */}
          {nextMod && (
            <NextModuleCard mod={nextMod} onOpen={openModule} />
          )}

          <Button variant="outline" className="w-full" onClick={goBack}>
            Back to All Modules
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Next Module Card ───────────────────────────────────────────

function NextModuleCard({ mod, onOpen }: { mod: EducationModule; onOpen: (mod: EducationModule) => void }) {
  const meta = CATEGORY_META[mod.category] || CATEGORY_META.budgeting;

  return (
    <Card className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => onOpen(mod)}>
      <CardContent className="py-4">
        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Up Next</p>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg ${meta.bg} flex items-center justify-center text-lg`}>
              {meta.icon}
            </div>
            <div>
              <h4 className="font-semibold text-sm">{mod.title}</h4>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${DIFFICULTY_COLORS[mod.difficulty] || ''}`}>
                  {mod.difficulty}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  <Clock className="h-3 w-3 inline mr-0.5" />{estimateReadTime(mod)} min
                </span>
              </div>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 text-primary" />
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Rich Text Renderer ─────────────────────────────────────────

const FINANCIAL_KEYWORDS = [
  'SIP', 'SIPs', 'NPS', 'ELSS', 'CIBIL', 'UPI', 'EMI', 'EMIs',
  'EPF', 'VPF', 'PPF', 'FD', 'FDs', 'LTCG', 'STCG', 'SEBI',
  'NAV', 'AUM', 'BNPL', 'APR', 'ITR', 'HRA', 'LTA',
  'ULIPs', 'REITs', 'InvITs', 'ETFs', 'ETF', 'RuPay',
  'Section 80C', 'Section 80D', 'Section 24', '80C', '80D',
  '80CCD', '80CCD\\(1B\\)', 'CPI',
];

/**
 * Tokenizes a plain-text string into typed segments for rich rendering.
 * Order matters: earlier regex matches take priority.
 */
function tokenize(text: string): Array<{ type: 'text' | 'rupee' | 'percent' | 'quote' | 'keyword'; value: string }> {
  // Combined regex with named-ish groups via alternation order:
  // 1) Rupee amounts  2) Percentages  3) Quoted strings  4) Financial keywords  5) Plain text
  const combined = new RegExp(
    [
      `(₹[\\d,]+(?:\\.\\d+)?(?:\\s*(?:lakh|crore|/\\w+))?)`,          // rupee
      `(\\d+(?:[–\\-]\\d+)?%)`,                                        // percent
      `(?:"([^"]+)"|"([^"]+)")`,                                       // quotes (smart + straight)
      `\\b(${FINANCIAL_KEYWORDS.join('|')})\\b`,                        // keywords
    ].join('|'),
    'g'
  );

  const tokens: Array<{ type: 'text' | 'rupee' | 'percent' | 'quote' | 'keyword'; value: string }> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = combined.exec(text)) !== null) {
    // Push plain text before this match
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }

    if (match[1]) {
      tokens.push({ type: 'rupee', value: match[1] });
    } else if (match[2]) {
      tokens.push({ type: 'percent', value: match[2] });
    } else if (match[3] || match[4]) {
      tokens.push({ type: 'quote', value: match[3] || match[4] });
    } else if (match[5]) {
      tokens.push({ type: 'keyword', value: match[5] });
    }

    lastIndex = match.index + match[0].length;
  }

  // Trailing plain text
  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return tokens;
}

/**
 * Splits text on ` — ` (em-dash with spaces) into visual paragraphs,
 * then renders each paragraph with inline rich formatting.
 */
function RichText({ text, className = '' }: { text: string; className?: string }) {
  // Split into paragraphs on em-dash boundaries or double-space patterns
  const paragraphs = text.split(/\s—\s/);

  return (
    <div className={`space-y-2 text-muted-foreground leading-relaxed ${className}`}>
      {paragraphs.map((para, pIdx) => (
        <p key={pIdx}>
          {tokenize(para).map((token, tIdx) => {
            switch (token.type) {
              case 'rupee':
                return (
                  <span key={tIdx} className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 font-semibold text-[0.92em] mx-0.5">
                    {token.value}
                  </span>
                );
              case 'percent':
                return (
                  <span key={tIdx} className="font-semibold text-foreground">
                    {token.value}
                  </span>
                );
              case 'quote':
                return (
                  <span key={tIdx} className="italic bg-accent/50 px-1 rounded text-foreground">
                    &ldquo;{token.value}&rdquo;
                  </span>
                );
              case 'keyword':
                return (
                  <span key={tIdx} className="font-medium text-primary/90 border-b border-dashed border-primary/30">
                    {token.value}
                  </span>
                );
              default:
                return <span key={tIdx}>{token.value}</span>;
            }
          })}
        </p>
      ))}
    </div>
  );
}
