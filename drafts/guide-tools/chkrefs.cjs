const fs = require("fs"); const [content, shots] = process.argv.slice(2);
global.window = {}; eval(fs.readFileSync(content, "utf8")); const S = JSON.parse(fs.readFileSync(shots, "utf8"));
const G = window.GUIDE; let bad = 0;
const chk = (where, s, h) => { if (!s) return; if (!S[s]) { console.log(where, "no shot", s); bad++; return; } for (const i of h || []) if (!S[s].r[i]) { console.log(where, s, "missing rect", i); bad++; } };
for (const t of G.topics) for (const st of t.steps || []) if (t.live !== false) chk(t.id, st.s, st.h);
for (const k of Object.keys(G.quick || {})) for (const q of G.quick[k]) chk("quick." + k, q.s, q.h);
for (const t of G.tips || []) chk("tip " + (t.title || ""), t.s, t.h);
console.log("bad refs:", bad);
