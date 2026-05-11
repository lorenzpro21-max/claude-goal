import { spawnSync } from 'child_process';
import { GoalState, RunRecord, saveState } from './state.js';
import { readProgress, getGitDiff, getGitLog, appendProgress } from './progress.js';
import type { ProjectContext, TestResult } from './context.js';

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

export function buildRunPrompt(
  state: GoalState,
  ctx: ProjectContext,
  runDir: string
): string {
  const runNum = state.runs.length + 1;

  const projectBlock = [
    ctx.readme ? `README:\n${ctx.readme}` : '',
    ctx.packageInfo ? `Package: ${ctx.packageInfo}` : '',
    ctx.language !== 'unknown' ? `Language: ${ctx.language}` : '',
    ctx.testCommand ? `Test command: ${ctx.testCommand}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const priorProgress = readProgress(runDir);
  const gitDiff = getGitDiff(runDir, 3000);
  const gitLog = getGitLog(runDir);

  const priorBlock = priorProgress
    ? `Prior run log (CLAUDE_GOAL_PROGRESS.md):\n${priorProgress}`
    : '';

  const diffBlock = gitDiff
    ? `Current code changes vs original:\n\`\`\`diff\n${gitDiff}\n\`\`\``
    : '';

  const logBlock = gitLog ? `Commits so far:\n${gitLog}` : '';

  const sections = [
    `You are working toward a persistent coding goal. This is run #${runNum}.`,
    `GOAL: ${state.goal}`,
    projectBlock && `PROJECT CONTEXT:\n${projectBlock}`,
    priorBlock && `PRIOR PROGRESS:\n${priorBlock}`,
    diffBlock && `CODE STATE:\n${diffBlock}`,
    logBlock && `GIT LOG:\n${logBlock}`,
    `INSTRUCTIONS:
Work toward the goal. Make concrete changes to the codebase.
${ctx.testCommand ? `After making changes, run \`${ctx.testCommand}\` and report the results.` : ''}
Do not repeat work that was already done in prior runs.
End your response with a brief summary of what you did this run, then one of:
- GOAL_COMPLETE — the goal is fully and verifiably achieved
- GOAL_INCOMPLETE — more work remains (explain what)`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return sections;
}

export function extractWorkSummary(output: string): string {
  const lines = output.trim().split('\n');
  return lines.slice(-25).join('\n');
}

export function isComplete(output: string): boolean {
  return output.includes('GOAL_COMPLETE') && !output.includes('GOAL_INCOMPLETE');
}

export function recordRun(
  state: GoalState,
  result: RunResult,
  runDir: string,
  testResult: TestResult | null
): RunRecord {
  const summary = extractWorkSummary(result.output);
  const complete = isComplete(result.output);
  const status = complete ? 'GOAL_COMPLETE' : 'GOAL_INCOMPLETE';

  appendProgress(runDir, state.runs.length + 1, summary, testResult, status);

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
  if (complete) state.status = 'completed';

  saveState(state);
  return record;
}
