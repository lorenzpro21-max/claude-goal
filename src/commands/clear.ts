import chalk from 'chalk';
import { clearState, loadState } from '../core/state.js';
import { deleteBranch, removeWorktree } from '../core/worktree.js';

export function clearGoal(): void {
  const state = loadState();
  if (!state) {
    console.log(chalk.dim('\n  No active goal to clear.\n'));
    return;
  }

  if (state.worktree_path) {
    removeWorktree(state.worktree_path, state.project_dir);
    console.log(chalk.dim(`  Removed worktree`));
  }

  if (state.branch_name) {
    deleteBranch(state.branch_name, state.project_dir);
    console.log(chalk.dim(`  Deleted branch ${state.branch_name}`));
  }

  clearState();
  console.log(chalk.green('\n  ✓ Goal cleared.\n'));
}
