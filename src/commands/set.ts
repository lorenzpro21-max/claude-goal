import { mkdirSync } from 'fs';
import { join } from 'path';
import ora from 'ora';
import chalk from 'chalk';
import { initState, loadState, saveState } from '../core/state.js';
import { buildRunPrompt, isComplete, recordRun, runClaude } from '../core/runner.js';
import { setupWorktree } from '../core/worktree.js';
import { detectProjectContext, runTests } from '../core/context.js';
import { verifyGoalComplete } from '../core/verify.js';
import { notifyComplete, notifySlack } from '../utils/notify.js';
import {
  printGoalStarted,
  printMaxRunsReached,
  printRunComplete,
  printRunHeader,
  printVerifying,
  printVerifyFailed,
} from '../utils/display.js';

interface SetOptions {
  maxRuns: number;
  timeout: number;
  local: boolean;
  slackWebhook?: string;
  noVerify?: boolean;
}

export async function setGoal(goal: string, opts: SetOptions): Promise<void> {
  const projectDir = process.cwd();

  if (opts.local) {
    mkdirSync(join(projectDir, '.claude-goal'), { recursive: true });
  }

  const state = initState(goal, projectDir, opts.maxRuns);

  const wt = setupWorktree(state.id, projectDir);
  if (wt) {
    state.worktree_path = wt.worktreePath;
    state.branch_name = wt.branchName;
    console.log(chalk.dim(`  Branch: ${chalk.italic(wt.branchName)}`));
  } else {
    console.log(chalk.yellow('  ⚠  Not a git repo — running directly in working directory'));
  }

  saveState(state);

  const runDir = state.worktree_path ?? projectDir;
  const ctx = detectProjectContext(runDir);

  if (ctx.testCommand) {
    console.log(chalk.dim(`  Tests: ${ctx.testCommand}`));
  }

  printGoalStarted(goal);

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

    // Run Claude
    const spinner = ora({ text: 'Claude is working...', color: 'cyan' }).start();
    const prompt = buildRunPrompt(state, ctx, runDir);
    const result = runClaude(prompt, runDir, opts.timeout * 1000);
    spinner.stop();

    const lines = result.output.trim().split('\n');
    console.log(lines.slice(-15).join('\n'));

    // Run tests if available
    let testResult = null;
    if (ctx.testCommand) {
      const testSpinner = ora({ text: `Running ${ctx.testCommand}...`, color: 'yellow' }).start();
      testResult = runTests(ctx.testCommand, runDir);
      testSpinner.stop();
      const icon = testResult.passed ? chalk.green('✓') : chalk.red('✗');
      console.log(`${icon} Tests ${testResult.passed ? 'passed' : 'failed'}`);
      if (!testResult.passed) {
        console.log(chalk.dim(testResult.output.slice(-300)));
      }
    }

    const record = recordRun(state, result, runDir, testResult);

    // Verify before declaring complete
    if (record.complete && !opts.noVerify) {
      printVerifying();
      const verification = verifyGoalComplete(goal, runDir, testResult, Math.min(opts.timeout * 1000, 120_000));
      if (!verification.verified) {
        printVerifyFailed(verification.reason);
        record.complete = false;
        state.status = 'running';
        // Update the last run record and re-save
        state.runs[state.runs.length - 1].complete = false;
        state.runs[state.runs.length - 1].progress_assessment = `Verification failed: ${verification.reason}`;
        saveState(state);
        continue;
      }
    }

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

    const fresh = loadState();
    if (fresh?.status === 'paused') {
      console.log('\n  Detected pause signal — stopping.');
      break;
    }
  }
}
