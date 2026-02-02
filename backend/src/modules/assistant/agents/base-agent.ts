/**
 * Base Agent Class
 * Provides role validation and boundary checking for all agents
 */

import { AgentRole, getAgentById, validateAgentScope, AGENT_ROLES } from '../agent-registry.js';

// =============================================================================
// INTERFACES
// =============================================================================

export interface AgentResponse<T = unknown> {
  success: boolean;
  data?: T;
  agentId: string;
  agentName: string;
  withinScope: boolean;
  confidence?: number;
  suggestion?: string;
  alternativeAgent?: string;
  error?: string;
}

export interface ScopeValidation {
  isValid: boolean;
  reason?: string;
  suggestedAgent?: string;
  suggestedAgentName?: string;
}

// =============================================================================
// BASE AGENT CLASS
// =============================================================================

export abstract class BaseAgent {
  protected agentId: string;
  protected role: AgentRole;

  constructor(agentId: string) {
    this.agentId = agentId;
    const role = getAgentById(agentId);
    if (!role) {
      throw new Error(`Agent role not found: ${agentId}`);
    }
    this.role = role;
  }

  /**
   * Get agent info
   */
  getInfo(): { id: string; name: string; description: string } {
    return {
      id: this.role.id,
      name: this.role.name,
      description: this.role.description,
    };
  }

  /**
   * Validate if a query is within this agent's scope
   */
  validateScope(query: string): ScopeValidation {
    const result = validateAgentScope(this.agentId, query);
    
    if (!result.isValid && result.suggestedAgent) {
      const suggestedRole = getAgentById(result.suggestedAgent);
      return {
        isValid: false,
        reason: result.reason,
        suggestedAgent: result.suggestedAgent,
        suggestedAgentName: suggestedRole?.name,
      };
    }

    return {
      isValid: result.isValid,
      reason: result.reason,
    };
  }

  /**
   * Check if query matches agent's responsibilities
   */
  protected matchesResponsibilities(query: string): boolean {
    const lowerQuery = query.toLowerCase();
    
    // Check keywords
    for (const keyword of this.role.keywords) {
      if (lowerQuery.includes(keyword.toLowerCase())) {
        return true;
      }
    }

    // Check weighted keywords
    for (const keyword of Object.keys(this.role.keywordWeights)) {
      if (lowerQuery.includes(keyword.toLowerCase())) {
        return true;
      }
    }

    return false;
  }

  /**
   * Get agent's responsibilities as formatted string
   */
  getResponsibilities(): string {
    return this.role.responsibilities.map(r => `• ${r}`).join('\n');
  }

  /**
   * Get agent's boundaries as formatted string
   */
  getBoundaries(): string {
    return this.role.boundaries.map(b => `• ${b}`).join('\n');
  }

  /**
   * Create a standard response wrapper
   */
  protected createResponse<T>(data: T, query?: string): AgentResponse<T> {
    const validation = query ? this.validateScope(query) : { isValid: true };

    return {
      success: true,
      data,
      agentId: this.role.id,
      agentName: this.role.name,
      withinScope: validation.isValid,
      suggestion: validation.reason,
      alternativeAgent: validation.suggestedAgent,
    };
  }

  /**
   * Create an error response
   */
  protected createErrorResponse(error: string, query?: string): AgentResponse {
    const validation = query ? this.validateScope(query) : { isValid: true };

    return {
      success: false,
      agentId: this.role.id,
      agentName: this.role.name,
      withinScope: validation.isValid,
      error,
      alternativeAgent: validation.suggestedAgent,
    };
  }

  /**
   * Create an out-of-scope response with suggestion
   */
  protected createOutOfScopeResponse(query: string): AgentResponse {
    const validation = this.validateScope(query);
    
    let suggestion = `This query is outside my scope. `;
    if (validation.suggestedAgentName) {
      suggestion += `Please try asking the ${validation.suggestedAgentName} instead.`;
    }

    return {
      success: false,
      agentId: this.role.id,
      agentName: this.role.name,
      withinScope: false,
      suggestion,
      alternativeAgent: validation.suggestedAgent,
      error: validation.reason,
    };
  }

  /**
   * Get example queries for this agent
   */
  getExampleQueries(): string[] {
    return this.role.exampleQueries;
  }

  /**
   * Get help text explaining what this agent does
   */
  getHelpText(): string {
    return `## ${this.role.name}

**Role:** ${this.role.description}

**What I can help with:**
${this.getResponsibilities()}

**What I cannot help with:**
${this.getBoundaries()}

**Example questions:**
${this.role.exampleQueries.map(q => `• "${q}"`).join('\n')}`;
  }
}

// =============================================================================
// AGENT ROLE VALIDATOR UTILITY
// =============================================================================

export class AgentRoleValidator {
  /**
   * Find the best agent for a query
   */
  static findBestAgent(query: string): { agentId: string; agentName: string; confidence: number } {
    const lowerQuery = query.toLowerCase();
    let bestAgent = { agentId: 'general', agentName: 'General', confidence: 0 };

    for (const agent of AGENT_ROLES) {
      if (agent.priority >= 10) continue; // Skip internal agents

      let score = 0;

      // Check weighted keywords
      for (const [keyword, weight] of Object.entries(agent.keywordWeights)) {
        if (lowerQuery.includes(keyword.toLowerCase())) {
          score += weight;
        }
      }

      // Check regular keywords
      for (const keyword of agent.keywords) {
        if (lowerQuery.includes(keyword.toLowerCase())) {
          score += 3;
        }
      }

      if (score > bestAgent.confidence) {
        bestAgent = {
          agentId: agent.id,
          agentName: agent.name,
          confidence: score,
        };
      }
    }

    return bestAgent;
  }

  /**
   * Get all agents that could handle a query (sorted by relevance)
   */
  static getMatchingAgents(query: string): Array<{ agentId: string; agentName: string; score: number }> {
    const lowerQuery = query.toLowerCase();
    const matches: Array<{ agentId: string; agentName: string; score: number }> = [];

    for (const agent of AGENT_ROLES) {
      if (agent.priority >= 10) continue;

      let score = 0;

      for (const [keyword, weight] of Object.entries(agent.keywordWeights)) {
        if (lowerQuery.includes(keyword.toLowerCase())) {
          score += weight;
        }
      }

      for (const keyword of agent.keywords) {
        if (lowerQuery.includes(keyword.toLowerCase())) {
          score += 3;
        }
      }

      if (score > 0) {
        matches.push({
          agentId: agent.id,
          agentName: agent.name,
          score,
        });
      }
    }

    return matches.sort((a, b) => b.score - a.score);
  }

  /**
   * Explain why an agent was selected
   */
  static explainSelection(query: string, agentId: string): string {
    const agent = getAgentById(agentId);
    if (!agent) return 'Unknown agent';

    const lowerQuery = query.toLowerCase();
    const matchedKeywords: string[] = [];

    for (const keyword of Object.keys(agent.keywordWeights)) {
      if (lowerQuery.includes(keyword.toLowerCase())) {
        matchedKeywords.push(keyword);
      }
    }

    for (const keyword of agent.keywords) {
      if (lowerQuery.includes(keyword.toLowerCase()) && !matchedKeywords.includes(keyword)) {
        matchedKeywords.push(keyword);
      }
    }

    if (matchedKeywords.length === 0) {
      return `${agent.name} selected by default`;
    }

    return `${agent.name} selected based on keywords: ${matchedKeywords.join(', ')}`;
  }
}
