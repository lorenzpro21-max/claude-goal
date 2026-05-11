import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { randomBytes } from 'crypto';

export type GoalStatus = 'running' | 'paused' | 'completed' | 'failed';

export interface RunRecord {
  run: number;
  started_at: string;
  ended_at: string;
  output_summary: string;
  progress_assessment: string;
  complete: boolean;
}

export interface GoalState {
  id: string;
  goal: string;
  status: GoalStatus;
  project_dir: string;
  worktree_path: string | null;
  branch_name: string | null;
  created_at: string;
  updated_at: string;
  runs: RunRecord[];
  last_progress_summary: string;
  max_runs: number;
}

function resolveStateDir(): string {
  const local = join(process.cwd(), '.claude-goal');
  if (existsSync(local)) return local;
  return join(homedir(), '.claude-goal');
}

function statePath(): string {
  return join(resolveStateDir(), 'state.json');
}

export function loadState(): GoalState | null {
  const p = statePath();
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, 'utf-8')) as GoalState;
  } catch {
    return null;
  }
}

export function saveState(state: GoalState): void {
  const dir = resolveStateDir();
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  state.updated_at = new Date().toISOString();
  writeFileSync(statePath(), JSON.stringify(state, null, 2), 'utf-8');
}

export function initState(goal: string, projectDir: string, maxRuns: number): GoalState {
  return {
    id: randomBytes(4).toString('hex'),
    goal,
    status: 'running',
    project_dir: projectDir,
    worktree_path: null,
    branch_name: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    runs: [],
    last_progress_summary: '',
    max_runs: maxRuns,
  };
}

export function clearState(): void {
  const p = statePath();
  if (existsSync(p)) unlinkSync(p);
}
