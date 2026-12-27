// Some hosts will not serve .bin files to visitors, so the sculptures travel as JSON: an array of base64 lines.
// node tools/pack.mjs family.bin assets/family.json
import { readFileSync, writeFileSync } from 'node:fs';
const [, , from, to] = process.argv, b = readFileSync(from), N = 49152, out = [];
for (let i = 0; i < b.length; i += N) out.push(JSON.stringify(b.subarray(i, i + N).toString('base64')));
writeFileSync(to, '[\n' + out.join(',\n') + '\n]\n');
