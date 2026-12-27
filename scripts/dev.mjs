// Starts the game server and the Vite dev server together. Ctrl+C stops both.
import { spawn } from 'node:child_process';
const run = (name) => spawn(`npm run ${name}`, { stdio: 'inherit', shell: true });
const jobs = [run('dev:server'), run('dev:client')];
const stop = (code = 0) => { for (const j of jobs) j.kill('SIGINT'); process.exitCode = code; };
for (const j of jobs) j.on('exit', (code) => stop(code ?? 0));
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
