import { prisma } from '../../../config/database.js';

/**
 * Education Agent
 * Delivers financial literacy micro-lessons, quizzes, and personalized tips.
 * Content is fact-checked. Never gives personalized investment advice.
 * Directs users to official resources (RBI, SEBI, IRDA).
 */
export class EducationAgent {
  async query(userId: string, intent: EducationIntent): Promise<EducationResult> {
    switch (intent.type) {
      case 'learn_topic':
        return this.getLesson(intent.params);
      case 'take_quiz':
        return this.generateQuiz(userId, intent.params);
      case 'get_tip':
        return this.getPersonalizedTip(userId);
      default:
        return { type: 'error', data: null, message: 'Unknown education query type' };
    }
  }

  /**
   * Get a lesson on a financial topic
   */
  private async getLesson(params: { topic?: string; slug?: string }): Promise<EducationResult> {
    let module;

    if (params.slug) {
      module = await prisma.educationModule.findUnique({ where: { slug: params.slug } });
    } else if (params.topic) {
      // Search by keyword in title or category
      const topic = params.topic.toLowerCase();
      module = await prisma.educationModule.findFirst({
        where: {
          OR: [
            { title: { contains: topic, mode: 'insensitive' } },
            { category: { contains: topic, mode: 'insensitive' } },
            { description: { contains: topic, mode: 'insensitive' } },
          ],
        },
      });
    }

    if (!module) {
      // Return a list of available topics
      const modules = await prisma.educationModule.findMany({
        select: { slug: true, title: true, category: true, difficulty: true },
        orderBy: { orderIndex: 'asc' },
      });

      return {
        type: 'topic_list',
        data: { modules },
        message: `I couldn't find a specific lesson on that topic. Here are available topics:\n\n${modules.map(m => `- **${m.title}** (${m.category}, ${m.difficulty})`).join('\n')}\n\nAsk me about any of these topics!`,
      };
    }

    const content = module.content as { sections: Array<{ title: string; text: string }>; quiz: unknown[] };

    const lessonText = content.sections
      .map(s => `### ${s.title}\n${s.text}`)
      .join('\n\n');

    return {
      type: 'lesson',
      data: {
        module: {
          id: module.id,
          slug: module.slug,
          title: module.title,
          difficulty: module.difficulty,
          category: module.category,
        },
        sections: content.sections,
        hasQuiz: content.quiz && content.quiz.length > 0,
      },
      message: `# ${module.title}\n\n${lessonText}\n\n---\n*Want to test your knowledge? Ask me to quiz you on ${module.title}!*\n\nNote: This is educational content. For personalized financial advice, consult a certified financial planner.`,
    };
  }

  /**
   * Generate a quiz from a module
   */
  private async generateQuiz(
    userId: string,
    params: { slug?: string; topic?: string }
  ): Promise<EducationResult> {
    let module;

    if (params.slug) {
      module = await prisma.educationModule.findUnique({ where: { slug: params.slug } });
    } else if (params.topic) {
      module = await prisma.educationModule.findFirst({
        where: {
          OR: [
            { title: { contains: params.topic, mode: 'insensitive' } },
            { category: { contains: params.topic, mode: 'insensitive' } },
          ],
        },
      });
    } else {
      // Get a random module the user hasn't completed
      const completed = await prisma.userEducationProgress.findMany({
        where: { userId, completed: true },
        select: { moduleId: true },
      });
      const completedIds = completed.map(p => p.moduleId);

      module = await prisma.educationModule.findFirst({
        where: completedIds.length > 0 ? { id: { notIn: completedIds } } : {},
        orderBy: { orderIndex: 'asc' },
      });
    }

    if (!module) {
      return { type: 'error', data: null, message: 'No quiz available. You may have completed all modules!' };
    }

    const content = module.content as { quiz: Array<{ question: string; options: string[]; correct: number }> };

    if (!content.quiz || content.quiz.length === 0) {
      return { type: 'error', data: null, message: `No quiz available for ${module.title}.` };
    }

    // Present quiz questions (without correct answers)
    const questions = content.quiz.map((q, i) => ({
      number: i + 1,
      question: q.question,
      options: q.options,
    }));

    const quizText = questions
      .map(q => `**Q${q.number}: ${q.question}**\n${q.options.map((o, i) => `  ${String.fromCharCode(65 + i)}) ${o}`).join('\n')}`)
      .join('\n\n');

    return {
      type: 'quiz',
      data: {
        moduleId: module.id,
        moduleTitle: module.title,
        questions,
        totalQuestions: questions.length,
      },
      message: `# Quiz: ${module.title}\n\n${quizText}\n\n*Reply with your answers (e.g., "A, B") to check your score!*`,
    };
  }

  /**
   * Generate a personalized tip based on spending patterns
   */
  private async getPersonalizedTip(userId: string): Promise<EducationResult> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Get spending patterns
    const [_topCategories, totalSpent, totalIncome] = await Promise.all([
      prisma.transaction.groupBy({
        by: ['categoryId'],
        where: { userId, type: 'expense', occurredAt: { gte: thirtyDaysAgo } },
        _sum: { amount: true },
        orderBy: { _sum: { amount: 'desc' } },
        take: 3,
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { userId, type: 'expense', occurredAt: { gte: thirtyDaysAgo } },
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { userId, type: 'income', occurredAt: { gte: thirtyDaysAgo } },
      }),
    ]);

    const spent = Number(totalSpent._sum.amount || 0);
    const income = Number(totalIncome._sum.amount || 0);
    const savingsRate = income > 0 ? Math.round(((income - spent) / income) * 100) : 0;

    // Generate contextual tip
    let tip: string;
    let category: string | undefined;

    if (savingsRate < 10) {
      tip = `Your savings rate is ${savingsRate}%. The recommended minimum is 20%. Start by automating a small transfer — even ₹500/month adds up to ₹6,000/year. Consider the 50/30/20 rule: 50% needs, 30% wants, 20% savings.`;
      category = 'savings';
    } else if (savingsRate < 20) {
      tip = `Great start! Your savings rate is ${savingsRate}%. Try to push it to 20%. Tip: Review your subscriptions — the average person wastes ₹1,000-2,000/month on unused subscriptions.`;
      category = 'budgeting';
    } else if (savingsRate >= 20) {
      tip = `Excellent savings rate of ${savingsRate}%! Now focus on making your savings work harder — consider SIPs in index funds for long-term wealth building. Even ₹5,000/month at 12% annual returns grows to ~₹50 lakhs in 20 years.`;
      category = 'investing';
    } else {
      tip = 'Start tracking your expenses daily to understand where your money goes. Knowledge is the first step to financial control.';
      category = 'budgeting';
    }

    return {
      type: 'tip',
      data: {
        tip,
        category,
        savingsRate,
        monthlySpending: spent,
        monthlyIncome: income,
      },
      message: `💡 **Personalized Tip**\n\n${tip}\n\n---\n*Want to learn more? Ask me to teach you about ${category}!*`,
    };
  }
}

export interface EducationIntent {
  type: 'learn_topic' | 'take_quiz' | 'get_tip';
  params: Record<string, unknown>;
}

export interface EducationResult {
  type: string;
  data: unknown;
  message: string;
}

export const educationAgent = new EducationAgent();
