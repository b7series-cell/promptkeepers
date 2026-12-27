// A small map of things and links. N: [id, name, group]; E: [from, to, words, sure] with sure 0 = found, 1 = worked out, 2 = not sure.
const $ = (i) => document.getElementById(i);
// pins: where each thing sits, "id x y, id x y"
const pins = (s) => Object.fromEntries(s.split(", ").map((q) => { const [k, x, y] = q.split(" "); return [k, { x: +x, y: +y }]; }));
const near = (E, id) => E.filter((e) => e[0] === id || e[1] === id), path = (E, a, b) => { const from = { [a]: null }, q = [a]; while (q.length) { const x = q.shift(); if (x === b) { const r = [x]; let y = x; while (from[y]) { y = from[y]; r.unshift(y); } return r; } for (const e of near(E, x)) { const y = e[0] === x ? e[1] : e[0]; if (!(y in from)) { from[y] = x; q.push(y); } } } return []; };
