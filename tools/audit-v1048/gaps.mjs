// v10.48 : plus longue période sans record de chaque partie simulée (fichiers <out>-runs/ de tools/sim-audit.mjs).
//   node tools/audit-v1048/gaps.mjs docs/mesures/v10.48/v10.48-final-runs [autre-dossier…]
import fs from 'node:fs';
for (const d of process.argv.slice(2)) for (const f of fs.readdirSync(d).sort()) {
  const j = JSON.parse(fs.readFileSync(d + '/' + f)); let best = 0, last = 0, maxGap = 0, at = '';
  const marks = {};
  for (const s of j.snaps) { const day = +s.label.slice(1); if ([30, 60, 90, 120, 150, 180].includes(day)) marks[day] = s.stage; if (s.stage > best) { if (day - last > maxGap) { maxGap = day - last; at = `J${last}->J${day} @${best}`; } best = s.stage; last = day; } }
  const endDay = +j.snaps.at(-1).label.slice(1); if (endDay - last > maxGap) { maxGap = endDay - last; at = `J${last}->fin @${best}`; }
  console.log(d.split('/').at(-1), f.slice(0, 18), 'plus long sans record', maxGap, at, JSON.stringify(marks), 'renaissances', j.rebirths.length);
}
