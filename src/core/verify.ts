import { runClaude } from './runner.js';
import { getGitDiff } from './progress.js';
import type { TestResult } from './context.js';

export interface VerifyResult {
  verified: boolean;
  reason: string;
}

export function verifyGoalComplete(
  goal: string,
  runDir: string,
  testResult: TestResult | null,
  timeoutMs: number
): VerifyResult {
  const diff = getGitDiff(runDir, 2000);

  const testBlock = testResult?.ran
    ? `\nTest results:\n${testResult.passed ? '✓ PASSED' : '✗ FAILED'}\n${testResult.output.slice(0, 400)}`
    : '';

  const diffBlock = diff
    ? `\nCode changes made:\n\`\`\`diff\n${diff}\n\`\`\``
    : '\nNo code changes were made.';

  const prompt = `You are verifying whether a coding goal has been fully achieved.

Goal: ${goal}
${diffBlock}
${testBlock}

Is this goal genuinely and completely achieved?
- Check that the changes actually address the goal
- If tests exist and failed, it is NOT complete
- If no changes were made but changes were needed, it is NOT complete
- Be strict — only confirm if you are confident

Respond with exactly one of:
VERIFIED — if the goal is fully and correctly complete
NOT_VERIFIED: <one-line reason> — if it is not complete`;

  const result = runClaude(prompt, runDir, timeoutMs);
  const output = result.output.trim();

  if (output.includes('VERIFIED') && !output.includes('NOT_VERIFIED')) {
    return { verified: true, reason: 'Verification passed' };
  }

  const match = output.match(/NOT_VERIFIED[:\s]+(.+)/);
  return {
    verified: false,
    reason: match?.[1]?.trim() ?? 'Verification failed — Claude not confident goal is complete',
  };
}
