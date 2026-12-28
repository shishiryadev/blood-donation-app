// One data model shared by the three apps.
export type App = 'Sourcebook' | 'Planline' | 'Groundswell' | 'Admin';
export type Doc = { id: string; name: string; type: string; added: string; lines: string[]; demo?: boolean };
export type Ask = { id: string; q: string; docId?: string; line?: number; at: string; answer?: string; by?: string };
export type Feedback = { id: string; text: string; source: string; demo?: boolean };
export type Theme = { id: string; name: string; fb: string[]; impact: number; value: number; align: number; effort: number; confidence: number };
export type Stage = 'Now' | 'Next' | 'Later';
export type Item = { id: string; themeId: string; name: string; problem: string; outcome: string; stage: Stage; status: string; projectId?: string; demo?: boolean };
export type Decision = { id: string; itemId: string; what: string; why: string; alternatives: string; tradeoff: string; expected: string; at: string };
export type Project = { id: string; name: string; objective: string; stakeholders: string; milestones: { name: string; date: string }[]; notes: string; themeId?: string; docIds: string[]; demo?: boolean };
export type Req = { id: string; projectId: string; kind: 'Requirement' | 'Assumption' | 'Dependency' | 'Question' | 'Risk'; text: string; source: string; why: string };
export type Status = 'Backlog' | 'To do' | 'In progress' | 'Done';
export type Story = { id: string; projectId: string; reqId?: string; title: string; description: string; value: string; priority: 'Must' | 'Should' | 'Could'; criteria: string; status: Status; blocked: string; points: number; reach: number; impact: number; confidence: number; sprintId?: string };
export type Sprint = { id: string; projectId: string; name: string; capacity: number };
export type State = {
  docs: Doc[]; asks: Ask[]; feedback: Feedback[]; themes: Theme[]; items: Item[]; decisions: Decision[];
  projects: Project[]; reqs: Req[]; stories: Story[]; sprints: Sprint[]; log: { at: string; app: App; text: string }[];
  settings: { workspace: string; followUps: boolean; requireDecision: boolean; members: { name: string; role: string }[] };
};
export const empty = (): State => ({ docs: [], asks: [], feedback: [], themes: [], items: [], decisions: [], projects: [], reqs: [], stories: [], sprints: [], log: [], settings: { workspace: 'My workspace', followUps: true, requireDecision: true, members: [] } });
const KEY = 'sy-ecosystem-v1';
export const uid = () => Math.random().toString(36).slice(2, 9);
export const now = () => new Date().toISOString();
export const note = (d: State, app: App, text: string) => { d.log.unshift({ at: now(), app, text }); d.log.length = Math.min(d.log.length, 200); };

/** Accept only data shaped like a workspace, whether it comes from storage or an imported file. */
export function parse(raw: string | null): State | null {
  try {
    const x = JSON.parse(raw ?? ''); const base = empty();
    if (!x || !Array.isArray(x.docs) || !Array.isArray(x.stories)) return null;
    for (const k of Object.keys(base) as (keyof State)[]) if (k !== 'settings' && !Array.isArray(x[k])) x[k] = [];
    x.settings = { ...base.settings, ...x.settings };
    if (!Array.isArray(x.settings.members)) x.settings.members = [];
    return x;
  } catch { return null; }
}
export type Update = (fn: (d: State) => void) => void;
