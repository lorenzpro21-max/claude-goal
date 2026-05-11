import chalk from 'chalk';
import { loadState, saveState } from '../core/state.js';
import { printNoGoal, printPaused } from '../utils/display.js';

export function pauseGoal(): void {
  const state = loadState();
  if (!state) {
    printNoGoal();
    return;
  }
  if (state.status !== 'running') {
    console.log(chalk.dim(`\n  Goal is already ${state.status}.`));
    return;
  }
  state.status = 'paused';
  saveState(state);
  printPaused();
}
