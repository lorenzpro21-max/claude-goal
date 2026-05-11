import chalk from 'chalk';
import { loadState } from '../core/state.js';
import { printNoGoal } from '../utils/display.js';

export function showLogs(): void {
  const state = loadState();
  if (!state) {
    printNoGoal();
    return;
  }

  if (state.runs.length === 0) {
    console.log(chalk.dim('\n  No runs recorded yet.\n'));
    return;
  }

  console.log(chalk.bold(`\nGoal: ${state.goal}`));
  console.log(chalk.dim(`Status: ${state.status}  |  ${state.runs.length} run(s)\n`));

  for (const run of state.runs) {
    const icon = run.complete ? chalk.green('✓') : chalk.yellow('↻');
    console.log(`${icon} Run #${run.run}  ${chalk.dim(new Date(run.ended_at).toLocaleString())}`);
    console.log(chalk.dim(run.output_summary.slice(0, 300)));
    console.log();
  }
}
