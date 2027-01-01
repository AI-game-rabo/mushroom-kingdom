import { mkdirSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { resolve } from 'node:path';
import '../../dist/config.js';
import '../../dist/live-events.js';
import '../../dist/lucky-system.js';
import '../../dist/event-expansion.js';

const [dir, projectId] = process.argv.slice(2);
if (!dir || !/^appgprj_[a-f0-9]+$/.test(projectId)) throw new Error('Provide an output directory and Site project ID.');
const target = resolve(dir);
mkdirSync(resolve(target, '.openai'), { recursive: true });
mkdirSync(resolve(target, 'dist/server'), { recursive: true });
const config = globalThis.MUSHROOM_CONFIG;
const frontends = [
  'https://mushroom-boss-world-forest.kuwahara-dev7.chatgpt.site',
  'https://ai-game-rabo.github.io'
];
const stages = config.stages.map(({ label, name, coins, materials }) => ({ label, name, coins, materials }));
const ids = config.characters.filter(c => !c.disabled).map(c => c.id);
const model = readFileSync(new URL('../online.mjs', import.meta.url), 'utf8');
const handler = readFileSync(new URL('./worker.mjs', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
writeFileSync(resolve(target, '.openai/hosting.json'), JSON.stringify({ project_id: projectId, d1: 'DB' }) + '\n');
writeFileSync(resolve(target, 'dist/server/index.js'), model + '\nconst frontends = ' + JSON.stringify(frontends) +
  ';\nconst stages = ' + JSON.stringify(stages) + ';\nconst characters = new Set(' + JSON.stringify(ids) + ');\n' + handler);
cpSync(new URL('./drizzle', import.meta.url), resolve(target, 'drizzle'), { recursive: true });
