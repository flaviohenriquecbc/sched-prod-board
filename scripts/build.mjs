import { execSync } from 'node:child_process';
import { cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';

const session = process.env.SCHED_SESSION ?? readFileSync(process.env.SCHED_SESSION_FILE, 'utf8').trim();
const sha = execSync('git rev-parse --short=12 HEAD').toString().trim();
rmSync('dist', { recursive: true, force: true });
cpSync('app', 'dist', { recursive: true });
const sub = (p, from, to) => writeFileSync(p, readFileSync(p, 'utf8').replaceAll(from, to));
sub('dist/index.html', '__BUILD_SHA__', sha);
sub('dist/config.js', '<session from start-challenge>', session);
console.log(sha);
