import { existsSync } from 'fs';
import { spawnSync } from 'child_process';
import { join } from 'path';

export interface WorktreeInfo {
  branchName: string;
  worktreePath: string;
}

function isGitRepo(dir: string): boolean {
  const result = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], {
    cwd: dir,
    encoding: 'utf-8',
  });
  return result.status === 0;
}

export function setupWorktree(goalId: string, projectDir: string): WorktreeInfo | null {
  if (!isGitRepo(projectDir)) return null;

  const branchName = `claude-goal/${goalId}`;
  const worktreePath = join(projectDir, '.claude-goal', 'worktree');

  // Clean up stale worktree from a prior run if it exists
  if (existsSync(worktreePath)) {
    spawnSync('git', ['worktree', 'remove', worktreePath, '--force'], { cwd: projectDir });
  }

  const result = spawnSync(
    'git',
    ['worktree', 'add', '-b', branchName, worktreePath, 'HEAD'],
    { cwd: projectDir, encoding: 'utf-8' }
  );

  if (result.status !== 0) {
    // Branch may already exist from a prior interrupted goal
    const result2 = spawnSync(
      'git',
      ['worktree', 'add', worktreePath, branchName],
      { cwd: projectDir, encoding: 'utf-8' }
    );
    if (result2.status !== 0) return null;
  }

  return { branchName, worktreePath };
}

export function removeWorktree(worktreePath: string, projectDir: string): void {
  if (!existsSync(worktreePath)) return;
  spawnSync('git', ['worktree', 'remove', worktreePath, '--force'], {
    cwd: projectDir,
    encoding: 'utf-8',
  });
}

export function deleteBranch(branchName: string, projectDir: string): void {
  spawnSync('git', ['branch', '-D', branchName], {
    cwd: projectDir,
    encoding: 'utf-8',
  });
}
