/**
 * Multi-Agent System Module
 * Exports all components for the two-way communicating multi-agent system
 */

// Schema and types
export * from './message-envelope.schema.js';

// Core infrastructure
export { messageBus, ROUTING_POLICY, type RoutingDecision } from './message-bus.js';

// Agent prompts
export { AGENT_PROMPTS, type AgentPromptKey } from './agent-prompts.js';

// Agents
export { adminOrchestrator } from './admin-orchestrator.js';
export { qualityGate } from './quality-gate.js';
export { complianceGuard } from './compliance-guard.js';
export { subscriptionDetectorAgent } from './subscription-detector.js';
export { budgetCoachAgent } from './budget-coach.js';

// Re-export commonly used types
export type {
  MessageEnvelope,
  AgentId,
  MessageType,
  MessageContext,
  MessageConstraints,
  LanguagePreference,
  ToneSetting,
  TaskRequestPayload,
  TaskResponsePayload,
  ClarificationPayload,
  CritiquePayload,
  CompliancePayload,
  RevisionPayload,
  FinalOutputPayload,
  GeneratedQuestion,
  ClarificationNeed,
  QualityIssue,
  ComplianceViolation,
} from './message-envelope.schema.js';
