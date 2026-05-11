import ora from 'ora';
import chalk from 'chalk';
import { loadState, saveState } from '../core/state.js';
import { buildRunPrompt, recordRun, runClaude } from '../core/runner.js';
import { detectProjectContext, runTests } from '../core/context.js';
import { verifyGoalComplete } from '../core/verify.js';
import { notifyComplete, notifySlack } from '../utils/notify.js';
import {
  printMaxRunsReached,
  printNoGoal,
  printRunComplete,
  printRunHeader,
  printVerifying,
  printVerifyFailed,
} from '../utils/display.js';

interface ResumeOptions {
  timeout: number;
  slackWebhook?: string;
  noVerify?: boolean;
}

export async function resumeGoal(opts: ResumeOptions): Promise<void> {
  const state = loadState();

  if (!state) { printNoGoal(); return; }
  if (state.status === 'completed') { console.log(chalk.green('\n  Goal already completed.')); return; }
  if (state.status === 'running') { console.log(chalk.yellow('\n  Goal is already running.')); return; }

  state.status = 'running';
  saveState(state);

  const runDir = state.worktree_path ?? state.project_dir;
  const ctx = detectProjectContext(runDir);

  if (state.branch_name) console.log(chalk.dim(`\n  Branch: ${chalk.italic(state.branch_name)}`));
  console.log(chalk.cyan('  Resuming: ') + chalk.bold(state.goal));
  console.log(chalk.dim(`  ${state.runs.length} run(s) done so far\n`));

  let runNum = state.runs.length;

  while (state.status === 'running') {
    runNum++;

    if (state.max_runs > 0 && runNum > state.max_runs) {
      printMaxRunsReached(state.max_runs);
      state.status = 'paused';
      saveState(state);
      break;
    }

    printRunHeader(runNum, state.goal);

    const spinner = ora({ text: 'Claude is working...', color: 'cyan' }).start();
    const prompt = buildRunPrompt(state, ctx, runDir);
    const result = runClaude(prompt, runDir, opts.timeout * 1000);
    spinner.stop();

    const lines = result.output.trim().split('\n');
    console.log(lines.slice(-15).join('\n'));

    let testResult = null;
    if (ctx.testCommand) {
      const testSpinner = ora({ text: `Running ${ctx.testCommand}...`, color: 'yellow' }).start();
      testResult = runTests(ctx.testCommand, runDir);
      testSpinner.stop();
      const icon = testResult.passed ? chalk.green('✓') : chalk.red('✗');
      console.log(`${icon} Tests ${testResult.passed ? 'passed' : 'failed'}`);
      if (!testResult.passed) console.log(chalk.dim(testResult.output.slice(-300)));
    }

    const record = recordRun(state, result, runDir, testResult);

    if (record.complete && !opts.noVerify) {
      printVerifying();
      const verification = verifyGoalComplete(state.goal, runDir, testResult, Math.min(opts.timeout * 1000, 120_000));
      if (!verification.verified) {
        printVerifyFailed(verification.reason);
        record.complete = false;
        state.status = 'running';
        state.runs[state.runs.length - 1].complete = false;
        state.runs[state.runs.length - 1].progress_assessment = `Verification failed: ${verification.reason}`;
        saveState(state);
        continue;
      }
    }

    printRunComplete(runNum, record.complete);

    if (record.complete) {
      notifyComplete(state.goal);
      if (opts.slackWebhook) await notifySlack(opts.slackWebhook, state.goal, runNum);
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
