import { spawnSync } from 'child_process';
import { GoalState, RunRecord, saveState } from './state.js';

export interface RunResult {
  output: string;
  exitCode: number;
  timedOut: boolean;
}

export function runClaude(prompt: string, projectDir: string, timeoutMs: number = 600_000): RunResult {
  const result = spawnSync(
    'claude',
    ['--print', '--output-format', 'text', '--permission-mode', 'bypassPermissions', '-p', prompt],
    {
      cwd: projectDir,
      encoding: 'utf-8',
      timeout: timeoutMs,
      maxBuffer: 10 * 1024 * 1024,
    }
  );

  return {
    output: (result.stdout ?? '') + (result.stderr ?? ''),
    exitCode: result.status ?? 1,
    timedOut: result.error?.message?.includes('ETIMEDOUT') ?? false,
  };
}

export function buildRunPrompt(state: GoalState): string {
  const prior = state.last_progress_summary
    ? `\n\nProgress so far (from prior runs):\n${state.last_progress_summary}`
    : '';

  const runNum = state.runs.length + 1;

  return `You are working toward a persistent goal. This is run #${runNum}.

Goal: ${state.goal}
${prior}

Work toward the goal now. Make concrete changes — edit files, run tests, fix failures.
After completing as much as you can this run, output a brief summary of what was done and what remains.
End your response with one of:
- GOAL_COMPLETE if the goal is fully achieved
- GOAL_INCOMPLETE if more work remains`;
}

export function extractProgressSummary(output: string): string {
  const lines = output.trim().split('\n');
  // Take the last 30 lines as the summary — captures what was done + status marker
  return lines.slice(-30).join('\n');
}

export function isComplete(output: string): boolean {
  return output.includes('GOAL_COMPLETE');
}

export function recordRun(state: GoalState, result: RunResult): RunRecord {
  const summary = extractProgressSummary(result.output);
  const complete = isComplete(result.output);

  const record: RunRecord = {
    run: state.runs.length + 1,
    started_at: new Date().toISOString(),
    ended_at: new Date().toISOString(),
    output_summary: summary,
    progress_assessment: complete ? 'Goal achieved.' : 'In progress.',
    complete,
  };

  state.runs.push(record);
  state.last_progress_summary = summary;

  if (complete) {
    state.status = 'completed';
  }

  saveState(state);
  return record;
}
