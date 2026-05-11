# claude-goal

**Persistent, multi-run goals for [Claude Code](https://claude.ai/code).**

Claude Code is exceptional for coding tasks — but it's session-bound. When the session ends, the context is gone. If you want to run a database migration, sweep a codebase for test coverage, or refactor a large module, you have to babysit it.

`claude-goal` fixes that. Set a goal, walk away. Claude works toward it across as many runs as it takes.

```bash
claude-goal set "migrate the entire codebase from JavaScript to TypeScript, keep all tests green"
```

That's it. Go get coffee.

---

## How it works

Each run, `claude-goal` builds a prompt from your goal + a summary of prior progress, runs Claude Code headlessly, captures what was done, and loops until Claude reports the goal is complete — or you tell it to pause.

```
claude-goal set "..."
  ↓
git worktree created  →  branch: claude-goal/<id>
  ↓
run #1 → claude works in worktree → progress summary saved
  ↓
run #2 → claude resumes → progress summary updated
  ↓
...
  ↓
GOAL_COMPLETE ✓
  ↓
macOS/Linux notification fired
  ↓
Review diff → git merge claude-goal/<id>
```

**Isolated by default.** When run inside a git repo, every goal gets its own branch and worktree. Claude edits happen there — your working branch is untouched until you explicitly merge. Outside a git repo, it runs directly in the working directory with a warning.

State is stored in `~/.claude-goal/state.json` (or `.claude-goal/` in the project dir with `--local`). It survives terminal closes, machine sleeps, and interruptions.

---

## Install

```bash
npm install -g claude-goal
```

Requires [Claude Code](https://claude.ai/code) to be installed (`claude` in PATH).

---

## Usage

```bash
# Set a goal and start working
claude-goal set "add comprehensive test coverage to src/api/"

# With options
claude-goal set "refactor auth module to use JWTs" --max-runs 10 --timeout 300

# Check what's happening
claude-goal status

# Pause after the current run finishes
claude-goal pause

# Pick up where it left off
claude-goal resume

# See what each run did
claude-goal logs

# Clear everything
claude-goal clear
```

### Options for `set` and `resume`

| Flag | Default | Description |
|------|---------|-------------|
| `--max-runs <n>` | `20` | Pause after N runs (safety limit) |
| `--timeout <seconds>` | `600` | Per-run timeout |
| `--local` | off | Store state in `.claude-goal/` (project-local) |
| `--slack-webhook <url>` | — | Slack webhook to ping on completion |

---

## Good goals to give it

- `"migrate all console.log calls to a structured logger"`
- `"add TypeScript types to every file in src/ — no any allowed"`
- `"write unit tests until coverage is above 80%"`
- `"find and fix all TODO comments in the codebase"`
- `"update all dependencies and fix any breaking changes"`
- `"add JSDoc to every exported function"`

## Tips

- **Be specific.** "improve the codebase" is hard to evaluate. "Add error handling to every API route" is clear.
- **Claude signals completion** by ending its output with `GOAL_COMPLETE`. If it never does, raise `--max-runs` or refine the goal.
- **Pause safely** from another terminal: `claude-goal pause` — it finishes the current run first.
- **Local vs global state:** Use `--local` for project-specific goals so state lives with the repo.

---

## Why this exists

OpenAI shipped `/goal` for Codex CLI in May 2026 — a native pause/resume lifecycle for multi-session coding goals. Claude Code doesn't have a native equivalent.

This is it.

---

## License

MIT © [Lorenzo Menéndez](https://impleia.com)
