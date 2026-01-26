/**
 * Middleware exports
 */

// Feature gating
export {
  getUserPlanType,
  getUserFeatures,
  canAccessFeature,
  checkUsageLimit,
  incrementUsage,
  enforceFeature,
  enforceUsageLimit,
  getFeatureSummary,
  withFeatureGate,
  FeatureGateError,
  type FeatureName,
  type LimitedFeature,
  type FeatureCheckResult,
} from "./feature-gate";

// Governance
export {
  requireAuth,
  requireVerified,
  requirePlan,
  logGovernanceEvent,
  getRequestMetadata,
  protectRoute,
  auditDataOperation,
  ensureUserOwnership,
  type AuthenticatedUser,
  type GovernanceContext,
} from "./governance";
