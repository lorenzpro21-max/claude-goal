#!/usr/bin/env node
import { Command } from 'commander';
import { printBanner } from './utils/display.js';
import { setGoal } from './commands/set.js';
import { resumeGoal } from './commands/resume.js';
import { showStatus } from './commands/status.js';
import { pauseGoal } from './commands/pause.js';
import { clearGoal } from './commands/clear.js';
import { showLogs } from './commands/logs.js';

const program = new Command();

program
  .name('claude-goal')
  .description('Persistent goal-pursuit for Claude Code')
  .version('0.1.0')
  .hook('preAction', printBanner);

program
  .command('set <goal>')
  .description('Set a goal and start working toward it')
  .option('-m, --max-runs <n>', 'max number of runs before pausing', (v) => parseInt(v), 20)
  .option('-t, --timeout <seconds>', 'timeout per run in seconds', (v) => parseInt(v), 600)
  .option('-l, --local', 'store state in .claude-goal/ (project-local) instead of ~/.claude-goal/', false)
  .option('-s, --slack-webhook <url>', 'Slack webhook URL to notify on completion')
  .option('--no-verify', 'skip verification step after GOAL_COMPLETE')
  .action(async (goal: string, opts) => {
    await setGoal(goal, {
      maxRuns: opts.maxRuns,
      timeout: opts.timeout,
      local: opts.local,
      slackWebhook: opts.slackWebhook,
      noVerify: !opts.verify,
    });
  });

program
  .command('resume')
  .description('Resume a paused or interrupted goal')
  .option('-t, --timeout <seconds>', 'timeout per run in seconds', (v) => parseInt(v), 600)
  .option('-s, --slack-webhook <url>', 'Slack webhook URL to notify on completion')
  .option('--no-verify', 'skip verification step after GOAL_COMPLETE')
  .action(async (opts) => {
    await resumeGoal({ timeout: opts.timeout, slackWebhook: opts.slackWebhook, noVerify: !opts.verify });
  });

program
  .command('pause')
  .description('Pause the running goal after the current run finishes')
  .action(() => pauseGoal());

program
  .command('status')
  .description('Show current goal status and progress')
  .action(() => showStatus());

program
  .command('logs')
  .description('Show run history and output summaries')
  .action(() => showLogs());

program
  .command('clear')
  .description('Clear the current goal and all state')
  .action(() => clearGoal());

program.parse();
