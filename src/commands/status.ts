import { loadState } from '../core/state.js';
import { printNoGoal, printStatus } from '../utils/display.js';

export function showStatus(): void {
  const state = loadState();
  if (!state) {
    printNoGoal();
    return;
  }
  printStatus(state);
  console.log();
}
