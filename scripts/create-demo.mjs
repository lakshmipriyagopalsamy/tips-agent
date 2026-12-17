#!/usr/bin/env node
// Creates a ready-to-practise TIPS demo project.
//   node scripts/create-demo.mjs <folder> [--tools claude,copilot,codex]
// The folder must not exist (or must be empty).

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
const toolsArg = args.includes('--tools') ? args[args.indexOf('--tools') + 1] : 'claude,copilot,codex,agents-md,generic';
if (!dir) { console.error('usage: node scripts/create-demo.mjs <folder> [--tools a,b]'); process.exit(1); }
const target = path.resolve(dir);
if (fs.existsSync(target) && fs.readdirSync(target).length) { console.error(`${target} exists and is not empty`); process.exit(1); }

const run = (cmd, a, opts = {}) => execFileSync(cmd, a, { cwd: target, stdio: opts.quiet ? 'ignore' : 'inherit', ...opts });
const git = (...a) => run('git', ['-c', 'user.name=TIPS demo', '-c', 'user.email=demo@example.com', ...a], { quiet: true });
const tips = (...a) => run(process.execPath, [path.join(PKG, 'bin', 'tips.mjs'), ...a]);

fs.cpSync(path.join(PKG, 'examples', 'demo-shop', 'app'), target, { recursive: true });
git('init', '-q', '-b', 'main');
git('add', '-A');
git('commit', '-q', '-m', 'Demo shop before TIPS');

console.log(`\nInstalling TIPS into ${target}\n`);
tips('init', '--tools', toolsArg, '--packs', 'payments,feature-flags,tdd', '--no-detect');
fs.copyFileSync(path.join(PKG, 'examples', 'demo-shop', 'team-pack.md'), path.join(target, '.tips', 'packs', 'team', 'shop-team.md'));
tips('validate');
git('add', '-A');
git('commit', '-q', '-m', 'Add TIPS');

console.log(`
Demo ready: ${target}

  cd "${target}"
  npm test                                   # the shop's own tests
  cat tickets/SHOP-482-coupon-codes.md       # the ticket to plan

Then open the folder in your AI tool and run /tips-plan with the ticket.
Walkthrough: TIPS Playbook, section "Try it: the demo shop".
`);
