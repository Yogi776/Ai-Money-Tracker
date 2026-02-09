import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  docs: [
    'intro',
    {
      type: 'category',
      label: 'Getting Started',
      items: [
        'getting-started/prerequisites',
        'getting-started/installation',
        'getting-started/quick-start',
        'getting-started/environment-variables',
      ],
    },
    {
      type: 'category',
      label: 'Architecture',
      items: [
        'architecture/overview',
        'architecture/monorepo-structure',
        'architecture/tech-stack',
        'architecture/database-schema',
        'architecture/migration-strategy',
      ],
    },
    {
      type: 'category',
      label: 'API Reference',
      items: [
        'api-reference/overview',
        'api-reference/auth',
        'api-reference/transactions',
        'api-reference/categories',
        'api-reference/budgets',
        'api-reference/recurring',
        'api-reference/analytics',
        'api-reference/forecast',
        'api-reference/search',
        'api-reference/assistant',
        'api-reference/smart-chat',
        'api-reference/loans',
        'api-reference/challenges',
        'api-reference/household',
        'api-reference/education',
        'api-reference/gamification',
        'api-reference/notifications',
        'api-reference/micro-savings',
        'api-reference/onboarding',
        'api-reference/health',
        'api-reference/audit',
      ],
    },
    {
      type: 'category',
      label: 'Frontend Guide',
      items: [
        'frontend-guide/overview',
        'frontend-guide/authentication',
        'frontend-guide/dashboard',
        'frontend-guide/transactions',
        'frontend-guide/ai-features',
        'frontend-guide/financial-tools',
        'frontend-guide/engagement',
      ],
    },
    {
      type: 'category',
      label: 'Deployment',
      items: [
        'deployment/overview',
        'deployment/ci-cd',
        'deployment/infrastructure',
        'deployment/docker',
      ],
    },
    {
      type: 'category',
      label: 'Developer Guide',
      items: [
        'developer-guide/contributing',
        'developer-guide/testing',
        'developer-guide/code-conventions',
        'developer-guide/shared-packages',
      ],
    },
  ],
};

export default sidebars;
