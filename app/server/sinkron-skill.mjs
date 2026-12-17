// Salin skill motionstudio dari repo ke ~/.claude/skills supaya Claude Code di terminal memakai versi terbaru.
// Pakai: npm run skill   (sumber utama = .claude/skills/motionstudio di repo ini)
import {cpSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const dari = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '.claude', 'skills', 'motionstudio');
const ke = path.join(os.homedir(), '.claude', 'skills', 'motionstudio');
cpSync(dari, ke, {recursive: true});
console.log('Skill disalin ke ' + ke);
