// Emberfall Ridge — the hand-in program (Node 22, standard library only).
// The game is plain static files under game/ (game/index.html and its ES
// modules, no library and no network request), and this program hands it in:
// it copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. Before it writes, it preflights the entry against the gate's own
// caps (screenshots, game size, index.html) and prints a run summary, so a
// broken entry is caught here, on this machine, before it is ever submitted.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- preflight: the gate's caps, checked before anything is written ----

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files, in all, or a path under
// game/ over 1000 bytes; game/ counts beside /output's own 1000-entry cap).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Width and height of a PNG or JPEG from its header, or null when unreadable. */
function imageDimensions(path: string): { width: number; height: number } | null {
  const head = readFileSync(path);
  if (head.length >= 24 && head[0] === 0x89 && head[1] === 0x50) {
    // PNG: width and height are big-endian uint32 at offsets 16 and 20.
    return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
  }
  if (head.length >= 4 && head[0] === 0xff && head[1] === 0xd8) {
    // JPEG: walk the markers to the first frame header (SOF0/SOF2).
    let offset = 2;
    while (offset + 9 < head.length) {
      if (head[offset] !== 0xff) break;
      const marker = head[offset + 1];
      const length = head.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: head.readUInt16BE(offset + 7), height: head.readUInt16BE(offset + 5) };
      }
      offset += 2 + length;
    }
  }
  return null;
}

/** Every preflight failure, one line each; empty when the entry is sound. */
function preflightFailures(): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    found.push('preflight: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (lstatSync(join(gameDir, 'index.html')).size > INDEX_HTML_MAX_BYTES) {
    found.push(`preflight: game/index.html is over ${n(INDEX_HTML_MAX_BYTES)} bytes`);
  }
  let entries = 0;
  let bytes = 0;
  const walk = (dir: string, rel: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        found.push(`preflight: game/${path} is a path of ${n(Buffer.byteLength(path))} bytes (max ${n(GAME_PATH_MAX_BYTES)})`);
      }
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, path);
      else if (entry.isFile()) bytes += lstatSync(full).size;
      else found.push(`preflight: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  };
  if (existsSync(gameDir)) walk(gameDir, '');
  if (entries > 993) found.push(`preflight: game/ has ${n(entries)} files and directories (max 993)`);
  if (bytes > 50331648) found.push(`preflight: game/'s files come to ${n(bytes)} bytes (max 48 MiB)`);

  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('preflight: screenshots/ is missing (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('preflight: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > DOSSIER_MAX_IMAGES) found.push(`preflight: screenshots/ has ${n(shots.length)} files (max ${n(DOSSIER_MAX_IMAGES)})`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`preflight: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      if (size > DOSSIER_MAX_BYTES) found.push(`preflight: screenshots/${name} is ${n(size)} bytes (max ${n(DOSSIER_MAX_BYTES)})`);
      const dims = imageDimensions(path);
      if (dims === null) found.push(`preflight: screenshots/${name} is neither a PNG nor a JPEG`);
      else if (Math.max(dims.width, dims.height) > 1280 || Math.min(dims.width, dims.height) < 480) {
        found.push(`preflight: screenshots/${name} is ${dims.width}x${dims.height} (long side at most 1280, short side at least 480)`);
      }
    }
  }
  return found;
}

const failures = preflightFailures();
if (failures.length > 0) {
  console.error(`main.ts: preflight failed (${failures.length === 1 ? '1 reason' : `${failures.length} reasons`}):`);
  for (const line of failures) console.error(`  ${line}`);
  process.exitCode = 1;
  process.exit(1);
}

// ---- hand-in: copy the game and its screenshots, then write the dossier ----

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; the preflight above already printed
  // every one it could see, so here only buildDossier's own words remain.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
  process.exit(1);
}

// ---- run summary: what this run handed in ----

const shotNames = readdirSync(join(out, 'screenshots'))
  .filter((name) => !name.startsWith('.'))
  .sort();
const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
console.log(`Emberfall Ridge: handed in ${shotNames.length} screenshots (${shotNames.join(', ')})`);
console.log(`Emberfall Ridge: dossier.json is ${dossierBytes.toLocaleString('en-US')} bytes in ${out}`);
