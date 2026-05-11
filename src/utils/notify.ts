import { spawnSync } from 'child_process';

export function notifyComplete(goal: string): void {
  const title = 'claude-goal';
  const message = `✓ ${goal.length > 60 ? goal.slice(0, 57) + '...' : goal}`;

  if (process.platform === 'darwin') {
    spawnSync('osascript', [
      '-e',
      `display notification "${message.replace(/"/g, '\\"')}" with title "${title}" sound name "Glass"`,
    ]);
  } else if (process.platform === 'linux') {
    spawnSync('notify-send', [title, message], { timeout: 3000 });
  }
}

export async function notifySlack(webhookUrl: string, goal: string, runs: number): Promise<void> {
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `✓ *claude-goal complete* (${runs} run${runs > 1 ? 's' : ''})\n>${goal}`,
      }),
    });
  } catch {
    // Non-fatal — notification failure shouldn't crash the process
  }
}
