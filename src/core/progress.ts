import { existsSync, readFileSync, appendFileSync } from 'fs';
import { spawnSync } from 'child_process';
import { join } from 'path';
import type { TestResult } from './context.js';

const PROGRESS_FILE = 'CLAUDE_GOAL_PROGRESS.md';

export function readProgress(dir: string): string {
  const p = join(dir, PROGRESS_FILE);
  if (!existsSync(p)) return '';
  return readFileSync(p, 'utf-8');
}

export function appendProgress(
  dir: string,
  runNum: number,
  workSummary: string,
  testResult: TestResult | null,
  status: 'GOAL_COMPLETE' | 'GOAL_INCOMPLETE'
): void {
  const p = join(dir, PROGRESS_FILE);
  const ts = new Date().toISOString();

  const diffStat = getGitDiffStat(dir);
  const testBlock = testResult?.ran
    ? `### Tests\n${testResult.passed ? '✓ PASSED' : '✗ FAILED'}\n\`\`\`\n${testResult.output.slice(0, 500)}\n\`\`\``
    : '';

  const entry = `
## Run #${runNum} — ${ts}

### Files changed
${diffStat || 'No changes detected'}

### Work done
${workSummary}

${testBlock}

### Status: ${status}

---
`;

  appendFileSync(p, entry, 'utf-8');
}

function getGitDiffStat(dir: string): string {
  const result = spawnSync('git', ['diff', 'HEAD', '--stat'], {
    cwd: dir,
    encoding: 'utf-8',
  });
  return result.stdout?.trim() ?? '';
}

export function getGitDiff(dir: string, maxChars: number = 3000): string {
  // First try staged + unstaged vs HEAD
  const result = spawnSync('git', ['diff', 'HEAD'], {
    cwd: dir,
    encoding: 'utf-8',
    maxBuffer: 2 * 1024 * 1024,
  });
  const diff = result.stdout?.trim() ?? '';
  if (!diff) return '';
  return diff.length > maxChars
    ? diff.slice(0, maxChars) + `\n\n... (diff truncated, ${diff.length - maxChars} more chars)`
    : diff;
}

export function getGitLog(dir: string): string {
  const result = spawnSync('git', ['log', '--oneline', '-10'], {
    cwd: dir,
    encoding: 'utf-8',
  });
  return result.stdout?.trim() ?? '';
}
