import { existsSync, readFileSync } from 'fs';
import { spawnSync } from 'child_process';
import { join } from 'path';

export interface ProjectContext {
  name: string;
  language: string;
  testCommand: string | null;
  readme: string;
  packageInfo: string;
}

export function detectProjectContext(dir: string): ProjectContext {
  let name = dir.split('/').at(-1) ?? 'project';
  let language = 'unknown';
  let testCommand: string | null = null;
  let packageInfo = '';
  let readme = '';

  // Node / TypeScript
  const pkgPath = join(dir, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
      name = pkg.name ?? name;
      language = 'TypeScript/JavaScript';
      packageInfo = `name: ${pkg.name ?? 'unknown'}, version: ${pkg.version ?? '?'}`;
      if (pkg.scripts?.test) testCommand = 'npm test';
      else if (pkg.scripts?.['test:unit']) testCommand = 'npm run test:unit';
    } catch { /* ignore */ }
  }

  // Python
  if (!testCommand && (existsSync(join(dir, 'pytest.ini')) || existsSync(join(dir, 'pyproject.toml')))) {
    language = 'Python';
    testCommand = 'pytest --tb=short -q';
  }

  // Go
  if (!testCommand && existsSync(join(dir, 'go.mod'))) {
    language = 'Go';
    testCommand = 'go test ./... -count=1';
  }

  // Rust
  if (!testCommand && existsSync(join(dir, 'Cargo.toml'))) {
    language = 'Rust';
    testCommand = 'cargo test --quiet';
  }

  // README
  for (const name of ['README.md', 'README.txt', 'README']) {
    const p = join(dir, name);
    if (existsSync(p)) {
      readme = readFileSync(p, 'utf-8').slice(0, 600);
      break;
    }
  }

  return { name, language, testCommand, readme, packageInfo };
}

export interface TestResult {
  ran: boolean;
  passed: boolean;
  output: string;
}

export function runTests(testCommand: string, dir: string): TestResult {
  const [cmd, ...args] = testCommand.split(' ');
  const result = spawnSync(cmd, args, {
    cwd: dir,
    encoding: 'utf-8',
    timeout: 60_000,
    env: { ...process.env, CI: 'true' },
  });

  const output = ((result.stdout ?? '') + (result.stderr ?? '')).trim();
  return {
    ran: true,
    passed: result.status === 0,
    output: output.slice(-1500), // last 1500 chars to avoid huge outputs
  };
}
