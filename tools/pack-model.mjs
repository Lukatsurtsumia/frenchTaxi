// Packs a .glb for the website:  node tools/pack-model.mjs model.glb public/assets/models/model.car
// The model licences (CGTrader Royalty Free) ask us to keep visitors from simply saving the 3D file.
// This only scrambles the bytes so the download does not open in 3D software. It is not real encryption:
// the browser has to be able to undo it (see unpack() in public/js/scene.js, same key).
import { readFileSync, writeFileSync } from 'node:fs';

const KEY = [0x5a, 0xc3, 0x17, 0x9e, 0x64, 0xb1, 0x2d];
const [, , input, output] = process.argv;
if (!input || !output) { console.error('Usage: node tools/pack-model.mjs <in.glb> <out.car>'); process.exit(1); }

const bytes = readFileSync(input);
if (bytes.toString('latin1', 0, 4) !== 'glTF') { console.error(`${input} is not a .glb file`); process.exit(1); }
for (let i = 0; i < bytes.length; i++) bytes[i] ^= KEY[i % KEY.length];
writeFileSync(output, bytes);
console.log(`${output}: ${(bytes.length / 1024).toFixed(0)} KB`);
