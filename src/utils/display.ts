import chalk from 'chalk';
import { GoalState } from '../core/state.js';

export function printBanner(): void {
  console.log(chalk.bold('\n  claude-goal') + chalk.dim('  persistent goals for Claude Code\n'));
}

export function printGoalStarted(goal: string): void {
  console.log(chalk.green('✓') + ' Goal set: ' + chalk.bold(goal));
  console.log(chalk.dim('  Claude will work toward this until done or you run: claude-goal pause\n'));
}

export function printRunHeader(runNum: number, goal: string): void {
  const ts = new Date().toLocaleTimeString();
  console.log(chalk.dim(`\n─────────────────────────────────────────`));
  console.log(chalk.cyan(`  Run #${runNum}`) + chalk.dim(`  ${ts}`));
  console.log(chalk.dim(`  Goal: ${goal.length > 60 ? goal.slice(0, 57) + '...' : goal}`));
  console.log(chalk.dim(`─────────────────────────────────────────\n`));
}

export function printRunComplete(runNum: number, complete: boolean): void {
  if (complete) {
    console.log(chalk.green('\n  ✓ Goal complete!') + chalk.dim(` (${runNum} run${runNum > 1 ? 's' : ''})`));
  } else {
    console.log(chalk.yellow(`\n  ↻ Run #${runNum} done, goal not yet complete — continuing...`));
  }
}

export function printStatus(state: GoalState): void {
  const statusColor = {
    running: chalk.cyan,
    paused: chalk.yellow,
    completed: chalk.green,
    failed: chalk.red,
  }[state.status];

  console.log(chalk.bold('\nGoal:   ') + state.goal);
  console.log(chalk.bold('Status: ') + statusColor(state.status));
  console.log(chalk.bold('Runs:   ') + state.runs.length + (state.max_runs ? ` / ${state.max_runs} max` : ''));
  console.log(chalk.bold('Since:  ') + new Date(state.created_at).toLocaleString());

  if (state.last_progress_summary) {
    console.log(chalk.bold('\nLast progress summary:'));
    console.log(chalk.dim(state.last_progress_summary.slice(0, 400) + (state.last_progress_summary.length > 400 ? '...' : '')));
  }
}

export function printMaxRunsReached(max: number): void {
  console.log(chalk.yellow(`\n  ⚠  Reached max runs (${max}). Use --max-runs to increase or run: claude-goal resume`));
}

export function printPaused(): void {
  console.log(chalk.yellow('\n  Goal paused. Resume with: claude-goal resume'));
}

export function printNoGoal(): void {
  console.log(chalk.dim('\n  No active goal. Set one with: claude-goal set "<your goal>"\n'));
}

export function printVerifying(): void {
  console.log(chalk.dim('\n  Verifying goal is genuinely complete...'));
}

export function printVerifyFailed(reason: string): void {
  console.log(chalk.yellow(`  ↻ Not verified: ${reason}`));
  console.log(chalk.dim('  Continuing toward goal...\n'));
}
