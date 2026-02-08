'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, EducationModule } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import { CheckCircle, Trophy, ArrowLeft, ChevronRight } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const difficultyColors: Record<string, string> = {
  beginner: 'bg-success/10 text-success',
  intermediate: 'bg-info/10 text-info',
  advanced: 'bg-primary/10 text-primary',
};

const categoryIcons: Record<string, string> = {
  budgeting: '💰',
  investing: '📈',
  debt: '💳',
  savings: '🏦',
  taxes: '📋',
};

export default function LearnPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedModule, setSelectedModule] = useState<EducationModule | null>(null);
  const [quizMode, setQuizMode] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  const { data: modulesData, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.education.modules(categoryFilter ? { category: categoryFilter } : undefined),
    queryFn: () => api.getEducationModules(categoryFilter ? { category: categoryFilter } : undefined),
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
      toast({ title: 'Lesson completed!' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to save progress', variant: 'destructive' });
    },
  });

  const modules = modulesData?.modules || [];
  const progress = progressData?.progress || [];
  const summary = progressData?.summary;
  const completedModuleIds = new Set(progress.filter(p => p.completed).map(p => p.moduleId));

  const handleQuizSubmit = () => {
    if (!selectedModule) return;
    const quiz = selectedModule.content.quiz;
    let correct = 0;
    quiz.forEach((q, i) => {
      if (quizAnswers[i] === q.correct) correct++;
    });
    const score = Math.round((correct / quiz.length) * 100);
    completeMutation.mutate({ moduleId: selectedModule.id, completed: true, score });
    setQuizSubmitted(true);
  };

  // Module detail view
  if (selectedModule) {
    const quiz = selectedModule.content.quiz;
    const sections = selectedModule.content.sections;
    let quizScore = 0;
    if (quizSubmitted) {
      quiz.forEach((q, i) => {
        if (quizAnswers[i] === q.correct) quizScore++;
      });
    }

    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <button
          onClick={() => { setSelectedModule(null); setQuizMode(false); setQuizAnswers({}); setQuizSubmitted(false); }}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft size={16} /> Back to Modules
        </button>

        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-2xl">{categoryIcons[selectedModule.category] || '📚'}</span>
            <h1 className="text-3xl font-bold tracking-tight">{selectedModule.title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${difficultyColors[selectedModule.difficulty] || ''}`}>
              {selectedModule.difficulty}
            </span>
            <span className="text-sm text-muted-foreground capitalize">{selectedModule.category}</span>
          </div>
        </div>

        {!quizMode ? (
          <>
            {/* Lesson Content */}
            <div className="space-y-6">
              {sections.map((section, i) => (
                <Card key={i}>
                  <CardContent className="pt-6">
                    <h3 className="font-semibold text-lg mb-2">{section.title}</h3>
                    <p className="text-muted-foreground leading-relaxed">{section.text}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            {quiz.length > 0 && (
              <div className="text-center">
                <Button size="lg" onClick={() => setQuizMode(true)}>
                  <Trophy size={18} className="mr-2" /> Take the Quiz
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            {/* Quiz Mode */}
            <div className="space-y-6">
              {quiz.map((q, qIdx) => (
                <Card key={qIdx} className={quizSubmitted ? (quizAnswers[qIdx] === q.correct ? 'border-success' : 'border-destructive') : ''}>
                  <CardContent className="pt-6">
                    <p className="font-medium mb-3">Q{qIdx + 1}: {q.question}</p>
                    <div className="space-y-2">
                      {q.options.map((opt, oIdx) => (
                        <button
                          key={oIdx}
                          onClick={() => !quizSubmitted && setQuizAnswers({ ...quizAnswers, [qIdx]: oIdx })}
                          className={`w-full text-left px-4 py-2.5 rounded-lg border transition-colors text-sm ${
                            quizSubmitted && oIdx === q.correct ? 'bg-success/10 border-success text-success' :
                            quizSubmitted && quizAnswers[qIdx] === oIdx && oIdx !== q.correct ? 'bg-destructive/10 border-destructive text-destructive' :
                            quizAnswers[qIdx] === oIdx ? 'bg-primary/10 border-primary' : 'hover:bg-accent'
                          }`}
                          disabled={quizSubmitted}
                        >
                          {String.fromCharCode(65 + oIdx)}) {opt}
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {!quizSubmitted ? (
              <Button
                size="lg"
                className="w-full"
                onClick={handleQuizSubmit}
                disabled={Object.keys(quizAnswers).length < quiz.length}
              >
                Submit Answers
              </Button>
            ) : (
              <Card className="bg-primary/5">
                <CardContent className="py-6 text-center">
                  <Trophy size={40} className="mx-auto text-primary mb-3" />
                  <h3 className="text-xl font-bold">Quiz Complete!</h3>
                  <p className="text-lg mt-1">Score: {quizScore}/{quiz.length} ({Math.round((quizScore / quiz.length) * 100)}%)</p>
                  <Button variant="outline" className="mt-4" onClick={() => { setSelectedModule(null); setQuizMode(false); setQuizAnswers({}); setQuizSubmitted(false); }}>
                    Back to Modules
                  </Button>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    );
  }

  // Module list view
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Financial Education</h1>
        <p className="text-muted-foreground mt-1">Learn about budgeting, investing, taxes, and more</p>
      </div>

      {/* Progress Summary */}
      {summary && (
        <Card className="bg-gradient-to-r from-primary/5 to-primary/10">
          <CardContent className="py-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Your Progress</p>
                <p className="text-2xl font-bold">{summary.completed}/{summary.totalModules} modules</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Average Score</p>
                <p className="text-2xl font-bold">{summary.averageScore}%</p>
              </div>
            </div>
            <div className="mt-3 w-full bg-muted rounded-full h-2">
              <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${summary.completionPercentage}%` }} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Category Filter */}
      <div className="flex gap-2 flex-wrap">
        <Button variant={categoryFilter === '' ? 'default' : 'outline'} size="sm" onClick={() => setCategoryFilter('')}>All</Button>
        {['budgeting', 'investing', 'debt', 'savings', 'taxes'].map(cat => (
          <Button key={cat} variant={categoryFilter === cat ? 'default' : 'outline'} size="sm" onClick={() => setCategoryFilter(cat)} className="capitalize">
            {categoryIcons[cat]} {cat}
          </Button>
        ))}
      </div>

      {/* Module Grid */}
      {isLoading ? (
        <PageSpinner />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((mod: EducationModule) => {
            const isCompleted = completedModuleIds.has(mod.id);
            return (
              <Card key={mod.id} className={`cursor-pointer hover:shadow-md transition-shadow ${isCompleted ? 'border-success/30' : ''}`} onClick={() => setSelectedModule(mod)}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-3">
                    <span className="text-2xl">{categoryIcons[mod.category] || '📚'}</span>
                    {isCompleted && <CheckCircle size={20} className="text-success" />}
                  </div>
                  <h3 className="font-semibold mb-1">{mod.title}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2">{mod.description}</p>
                  <div className="flex items-center justify-between mt-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${difficultyColors[mod.difficulty] || ''}`}>
                      {mod.difficulty}
                    </span>
                    <ChevronRight size={16} className="text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
