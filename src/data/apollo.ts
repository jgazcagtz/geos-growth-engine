import type { NodeId } from '../types';
import { APOLLO } from '../config/apollo';

/**
 * Apollo.io capability registry — which parts of the architecture the
 * platform powers natively, verified against the official docs
 * (docs.apollo.io · knowledge.apollo.io).
 *
 * Provenance taxonomy used across the whole demo:
 *  - 'apollo'    native Apollo.io capability (product feature)
 *  - 'system'    the company's own first-party systems (CRM, product, web)
 *  - 'custom'    custom orchestration we build on top (rules, agents, glue)
 *  - 'simulated' demo-only behavior (synthetic data, scripted runs)
 */

export type CapabilitySource = 'apollo' | 'system' | 'custom' | 'simulated';

export interface ApolloCapability {
  id: string;
  /** Official Apollo feature name (EN). */
  name: string;
  /** One-line role inside this architecture. */
  role: string;
  /** i18n key for the localized role line. */
  roleKey: string;
  /** Nodes in the architecture this capability feeds. */
  nodes: NodeId[];
  /** Feature surface as documented by Apollo (kept faithful). */
  surface: string;
  docs: string;
}

export const APOLLO_CAPABILITIES: ApolloCapability[] = [
  {
    id: 'icp',
    name: 'ICP · Personas · Scores',
    roleKey: 'apollo.icp.role',
    role: 'Define who matters: ideal customer profile, personas and fit scores.',
    nodes: ['account-graph', 'orchestrator'],
    surface: 'ICP definition · Persona scoring · Apollo Scores',
    docs: 'knowledge.apollo.io → Identify Your Ideal Customer Profile',
  },
  {
    id: 'discovery',
    name: 'Account & contact discovery',
    roleKey: 'apollo.discovery.role',
    role: 'Build account lists with 65+ filters across a 270M-contact database.',
    nodes: ['signals-ext', 'account-graph'],
    surface: 'Company Search · People Search · Lists',
    docs: 'docs.apollo.io → Company Search / People Search',
  },
  {
    id: 'enrichment',
    name: 'Data enrichment',
    roleKey: 'apollo.enrichment.role',
    role: 'Waterfall-enrich every account and contact: firmographics, contacts, phones.',
    nodes: ['account-graph'],
    surface: 'Company Enrichment · People Enrichment · waterfall',
    docs: 'docs.apollo.io → Enrichment API',
  },
  {
    id: 'intent',
    name: 'Buying Intent',
    roleKey: 'apollo.intent.role',
    role: 'Prioritize accounts showing research surges — the why-now behind every play.',
    nodes: ['signals-ext', 'orchestrator'],
    surface: 'Buying Intent signals · intent tiers',
    docs: 'knowledge.apollo.io → Buying Intent Overview',
  },
  {
    id: 'visitors',
    name: 'Website Visitors',
    roleKey: 'apollo.visitors.role',
    role: 'De-anonymize first-party web traffic into companies browsing your site.',
    nodes: ['signals-1p', 'account-graph'],
    surface: 'Website Visitors (Inbound)',
    docs: 'knowledge.apollo.io → Track Website Visitors',
  },
  {
    id: 'sequences',
    name: 'Sequences',
    roleKey: 'apollo.sequences.role',
    role: 'Multi-channel engagement: email, calls, tasks and social touches in one cadence.',
    nodes: ['channels'],
    surface: 'Sequences · emailer · task scheduling',
    docs: 'docs.apollo.io → Sequences API',
  },
  {
    id: 'workflows',
    name: 'Workflows & webhooks',
    roleKey: 'apollo.workflows.role',
    role: 'Event triggers that hand control to our orchestrator — and take it back.',
    nodes: ['orchestrator', 'channels'],
    surface: 'Workflows · webhooks · Assistant tasks',
    docs: 'docs.apollo.io → Webhooks / Assistant API',
  },
  {
    id: 'crm',
    name: 'CRM sync',
    roleKey: 'apollo.crm.role',
    role: 'Bidirectional Salesforce sync — activities in Apollo, truth in the CRM.',
    nodes: ['outcomes', 'human'],
    surface: 'Salesforce Pull/Push settings · field mapping',
    docs: 'knowledge.apollo.io → Integrate Salesforce with Apollo',
  },
];

/** NodeId → capabilities that power it (derived once). */
export const APOLLO_BY_NODE: Record<NodeId, ApolloCapability[]> = (() => {
  const map = Object.fromEntries(
    (['signals-1p', 'signals-ext', 'account-graph', 'orchestrator', 'lifecycle', 'channels', 'human', 'outcomes', 'experiments', 'governance'] as NodeId[]).map(
      (id) => [id, [] as ApolloCapability[]],
    ),
  ) as Record<NodeId, ApolloCapability[]>;
  for (const cap of APOLLO_CAPABILITIES) {
    for (const n of cap.nodes) {
      if (map[n]) map[n].push(cap);
    }
  }
  return map;
})();

/** True when the node carries at least one native Apollo capability. */
export function isApolloPowered(id: NodeId): boolean {
  return (APOLLO_BY_NODE[id]?.length ?? 0) > 0;
}

/** Legend line combining the platform name and the disclaimer anchor. */
export const APOLLO_LABEL = APOLLO.name;
