import { mkdirSync } from 'fs';
import { join } from 'path';
import ora from 'ora';
import chalk from 'chalk';
import { initState, loadState, saveState } from '../core/state.js';
import { buildRunPrompt, isComplete, recordRun, runClaude } from '../core/runner.js';
import { setupWorktree } from '../core/worktree.js';
import { notifyComplete, notifySlack } from '../utils/notify.js';
import {
  printGoalStarted,
  printMaxRunsReached,
  printRunComplete,
  printRunHeader,
} from '../utils/display.js';

interface SetOptions {
  maxRuns: number;
  timeout: number;
  local: boolean;
  slackWebhook?: string;
}

export async function setGoal(goal: string, opts: SetOptions): Promise<void> {
  const projectDir = process.cwd();

  if (opts.local) {
    mkdirSync(join(projectDir, '.claude-goal'), { recursive: true });
  }

  const state = initState(goal, projectDir, opts.maxRuns);

  // Set up isolated git worktree for safe autonomous edits
  const wt = setupWorktree(state.id, projectDir);
  if (wt) {
    state.worktree_path = wt.worktreePath;
    state.branch_name = wt.branchName;
    console.log(chalk.dim(`  Worktree: branch ${chalk.italic(wt.branchName)}`));
  } else {
    console.log(chalk.yellow('  ⚠  Not a git repo — running directly in working directory'));
  }

  saveState(state);
  printGoalStarted(goal);

  const runDir = state.worktree_path ?? projectDir;
  let runNum = 0;

  while (state.status === 'running') {
    runNum++;

    if (state.max_runs > 0 && runNum > state.max_runs) {
      printMaxRunsReached(state.max_runs);
      state.status = 'paused';
      saveState(state);
      break;
    }

    printRunHeader(runNum, goal);

    const spinner = ora({ text: 'Claude is working...', color: 'cyan' }).start();
    const prompt = buildRunPrompt(state);
    const result = runClaude(prompt, runDir, opts.timeout * 1000);
    spinner.stop();

    const lines = result.output.trim().split('\n');
    console.log(lines.slice(-15).join('\n'));

    const record = recordRun(state, result);
    printRunComplete(runNum, record.complete);

    if (record.complete) {
      notifyComplete(goal);
      if (opts.slackWebhook) await notifySlack(opts.slackWebhook, goal, runNum);

      if (state.branch_name) {
        console.log(
          chalk.bold('\n  Review & merge:\n') +
          chalk.cyan(`    git diff main...${state.branch_name}\n`) +
          chalk.cyan(`    git merge ${state.branch_name}\n`)
        );
      }
      break;
    }

    // Re-read state — user may have paused via `claude-goal pause` in another terminal
    const fresh = loadState();
    if (fresh?.status === 'paused') {
      console.log('\n  Detected pause signal — stopping.');
      break;
    }
  }
}
