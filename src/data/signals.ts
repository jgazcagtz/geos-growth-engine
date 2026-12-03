import type { SignalGroup } from '../types';

/**
 * status 'connected' = plausibly available today · 'potential' = connect over
 * time. Deliberately conservative — the demo does not imply access to
 * proprietary company data beyond public product surfaces.
 *
 * `via: 'apollo'` marks signals sourced through a native Apollo.io
 * capability (verified against docs.apollo.io / knowledge.apollo.io).
 */
export const SIGNAL_GROUPS: SignalGroup[] = [
  {
    id: 'signals-1p',
    title: 'First-party signals',
    subtitle: 'The company’s own product & systems',
    cadence: 'streaming · 60s',
    items: [
      { id: 'web', label: 'Website', note: 'Visits, pricing intent, content topics', status: 'connected', stage: 'mvp', via: 'apollo', viaNote: 'Website Visitors — anonymous traffic resolved to companies' },
      { id: 'product', label: 'Product usage', note: 'Cards issued, approvals, ERP sync, TravelPay', status: 'connected', stage: 'mvp' },
      { id: 'crm', label: 'CRM', note: 'Accounts, contacts, opportunities, stages', status: 'connected', stage: 'mvp' },
      { id: 'marketing', label: 'Marketing', note: 'Campaigns, webinars, content downloads', status: 'connected', stage: 'scale' },
      { id: 'email', label: 'Email engagement', note: 'Opens, replies, sequence position', status: 'connected', stage: 'mvp', via: 'apollo', viaNote: 'Sequences — sends, opens and replies logged in Apollo' },
      { id: 'activity', label: 'Customer activity', note: 'Logins, admin actions, feature discovery', status: 'potential', stage: 'scale' },
      { id: 'sales', label: 'Sales conversations', note: 'Call intelligence — topic & sentiment', status: 'potential', stage: 'scale', via: 'apollo', viaNote: 'Call recordings & conversation intelligence' },
      { id: 'support', label: 'Support', note: 'Tickets, sentiment, resolution time', status: 'potential', stage: 'scale' },
      { id: 'spend', label: 'Corporate spend', note: 'Volume, velocity, limits, policy events', status: 'potential', stage: 'vision' },
    ],
  },
  {
    id: 'signals-ext',
    title: 'External signals',
    subtitle: 'Market & company intelligence',
    cadence: 'batch · 24h',
    items: [
      { id: 'company', label: 'Company data', note: 'Registry, size, industry, subsidiaries', status: 'connected', stage: 'scale', via: 'apollo', viaNote: 'Company Enrichment — 65+ firmographic filters' },
      { id: 'firmo', label: 'Firmographics', note: 'Headcount, revenue band, geography', status: 'connected', stage: 'scale', via: 'apollo', viaNote: 'Company Enrichment · waterfall fills' },
      { id: 'funding', label: 'Funding', note: 'Rounds — strongest expansion trigger', status: 'potential', stage: 'scale', via: 'apollo', viaNote: 'Funding & job-change alerts' },
      { id: 'hiring', label: 'Hiring', note: 'Finance & ops roles opening', status: 'potential', stage: 'scale', via: 'apollo', viaNote: 'Company Job Postings' },
      { id: 'techno', label: 'Technographics', note: 'ERP, payroll, travel stack detected', status: 'potential', stage: 'vision', via: 'apollo', viaNote: 'Technographic filters' },
      { id: 'intent', label: 'Intent', note: 'Buying-intent surge topics', status: 'connected', stage: 'scale', via: 'apollo', viaNote: 'Buying Intent — research-surge prioritization' },
      { id: 'market', label: 'Market signals', note: 'Regulation, FX, expansion corridors', status: 'potential', stage: 'vision', via: 'apollo', viaNote: 'News Articles Search' },
    ],
  },
];
