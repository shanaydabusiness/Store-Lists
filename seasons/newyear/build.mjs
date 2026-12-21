// Builds public/newyear/newyear.css from newyear.src.css: each @@NAME@@ there becomes a small SVG (drawn below) as a
// data: image, so the theme's ornaments cost no extra requests. Run after changing either file:
//   node seasons/newyear/build.mjs
// The confetti in the store panel is placed by a seeded random generator, so the output is the same every time.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const P = "M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0Z"; // a four-point star, 24×24
const star = (x, y, s, fill) => `<path d='${P}' fill='${fill}' transform='translate(${x} ${y}) scale(${s})'/>`;
const svg = (vb, body) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}'>${body}</svg>`;
const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
const f2 = (n) => (Math.round(n * 100) / 100).toFixed(2);

// a small seeded random generator (mulberry32)
function rnd(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function confetti(w, h, n, seed, x0 = 0) {
  const r = rnd(seed), cols = ["#ecd29b", "#f6e6bd", "#c99a4a", "#dfe3e8", "#b9bfc8", "#f3dca6"];
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (w - x0), y = 4 + r() ** 1.6 * (h - 8), c = cols[Math.floor(r() * cols.length)], rot = Math.floor(r() * 181), k = r();
    if (k < 0.55) out += `<rect x='${f1(x)}' y='${f1(y)}' width='2.6' height='5.4' rx='.6' fill='${c}' opacity='${f2(0.55 + r() * 0.4)}' transform='rotate(${rot} ${f1(x)} ${f1(y)})'/>`;
    else if (k < 0.85) out += `<circle cx='${f1(x)}' cy='${f1(y)}' r='${f1(1 + r())}' fill='${c}' opacity='${f2(0.5 + r() * 0.4)}'/>`;
    else out += star(f1(x - 3), f1(y - 3), 0.25, c);
  }
  return out;
}
function burst(cx, cy, rad, col, n = 16) {
  let s = "";
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    s += `<line x1='${f1(cx + Math.cos(a) * rad * 0.35)}' y1='${f1(cy + Math.sin(a) * rad * 0.35)}' x2='${f1(cx + Math.cos(a) * rad)}' y2='${f1(cy + Math.sin(a) * rad)}'/>`;
    s += `<circle cx='${f1(cx + Math.cos(a) * rad * 1.12)}' cy='${f1(cy + Math.sin(a) * rad * 1.12)}' r='.9' fill='${col}' stroke='none'/>`;
  }
  return `<g stroke='${col}' stroke-width='.8' stroke-linecap='round'>${s}</g>`;
}
const CURL = "M2 1c5 1 7 4 4 6.5S1 10 4 13s6 1 7 4";
const ART = {
  STAR: svg("0 0 24 24", `<path d='${P}' fill='#f0d38e'/>`),
  STAR_BRAND: svg("0 0 24 24", `<path d='${P}' fill='#f3d993'/>`),
  STAR_HEAD: svg("0 0 24 24", `<path d='${P}' fill='#dcb86e'/>`),
  // three stars: gold, champagne and silver
  CLUSTER: svg("0 0 30 30", star(11, 1, 0.75, "#f0d38e") + star(1.5, 13, 0.34, "#f6e6bd") + star(22, 21.5, 0.27, "#dfe3e8")),
  CLUSTER_BRAND: svg("0 0 30 30", star(9, 2, 0.8, "#f6dc97") + star(1, 15, 0.3, "#f6e6bd") + star(22, 20, 0.28, "#dfe3e8")
    + "<rect x='24' y='4' width='2.4' height='4.6' rx='.5' fill='#dfe3e8' transform='rotate(28 25 6)'/>"),
  RIBBON_GOLD: svg("0 0 12 18", `<path d='${CURL}' fill='none' stroke='#e8c987' stroke-width='1.6' stroke-linecap='round'/>`),
  // after each month's heading: rule, star, rule
  ORNAMENT: svg("0 0 46 10", "<path d='M0 5h15M31 5h15' stroke='#d9b469' stroke-width='.8'/>" + star(18, 0, 5 / 12, "#ecc97f")),
  // the store panel's top corner: confetti and two distant fireworks
  // (the approved 2027 placement, kept as drawn; confetti(240, 80, 14, seed, 100) + two burst()s makes a new one)
  DRAWER_A3: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 90'><path d='M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0Z' fill='#f6e6bd' transform='translate(161.8 15.9) scale(0.25)'/><rect x='100.9' y='28.0' width='2.6' height='5.4' rx='.6' fill='#b9bfc8' opacity='0.92' transform='rotate(20 100.9 28.0)'/><path d='M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0Z' fill='#f6e6bd' transform='translate(195.0 44.3) scale(0.25)'/><rect x='233.2' y='22.1' width='2.6' height='5.4' rx='.6' fill='#f6e6bd' opacity='0.60' transform='rotate(60 233.2 22.1)'/><rect x='222.0' y='75.0' width='2.6' height='5.4' rx='.6' fill='#ecd29b' opacity='0.85' transform='rotate(176 222.0 75.0)'/><circle cx='114.2' cy='14.0' r='1.4' fill='#f3dca6' opacity='0.54'/><circle cx='137.3' cy='9.9' r='1.2' fill='#c99a4a' opacity='0.85'/><rect x='223.1' y='4.7' width='2.6' height='5.4' rx='.6' fill='#dfe3e8' opacity='0.64' transform='rotate(125 223.1 4.7)'/><rect x='203.1' y='59.6' width='2.6' height='5.4' rx='.6' fill='#b9bfc8' opacity='0.78' transform='rotate(0 203.1 59.6)'/><rect x='225.3' y='9.6' width='2.6' height='5.4' rx='.6' fill='#ecd29b' opacity='0.92' transform='rotate(21 225.3 9.6)'/><rect x='170.1' y='33.5' width='2.6' height='5.4' rx='.6' fill='#b9bfc8' opacity='0.71' transform='rotate(50 170.1 33.5)'/><rect x='189.4' y='5.6' width='2.6' height='5.4' rx='.6' fill='#b9bfc8' opacity='0.79' transform='rotate(37 189.4 5.6)'/><circle cx='234.2' cy='4.7' r='1.1' fill='#b9bfc8' opacity='0.61'/><rect x='239.3' y='75.8' width='2.6' height='5.4' rx='.6' fill='#ecd29b' opacity='0.91' transform='rotate(180 239.3 75.8)'/><g stroke='#ecc97f' stroke-width='.8' stroke-linecap='round'><line x1='76.3' y1='34.0' x2='88.0' y2='34.0'/><circle cx='90.2' cy='34.0' r='.9' fill='#ecc97f' stroke='none'/><line x1='75.8' y1='36.4' x2='86.6' y2='40.9'/><circle cx='88.6' cy='41.7' r='.9' fill='#ecc97f' stroke='none'/><line x1='74.5' y1='38.5' x2='82.7' y2='46.7'/><circle cx='84.3' cy='48.3' r='.9' fill='#ecc97f' stroke='none'/><line x1='72.4' y1='39.8' x2='76.9' y2='50.6'/><circle cx='77.7' cy='52.6' r='.9' fill='#ecc97f' stroke='none'/><line x1='70.0' y1='40.3' x2='70.0' y2='52.0'/><circle cx='70.0' cy='54.2' r='.9' fill='#ecc97f' stroke='none'/><line x1='67.6' y1='39.8' x2='63.1' y2='50.6'/><circle cx='62.3' cy='52.6' r='.9' fill='#ecc97f' stroke='none'/><line x1='65.5' y1='38.5' x2='57.3' y2='46.7'/><circle cx='55.7' cy='48.3' r='.9' fill='#ecc97f' stroke='none'/><line x1='64.2' y1='36.4' x2='53.4' y2='40.9'/><circle cx='51.4' cy='41.7' r='.9' fill='#ecc97f' stroke='none'/><line x1='63.7' y1='34.0' x2='52.0' y2='34.0'/><circle cx='49.8' cy='34.0' r='.9' fill='#ecc97f' stroke='none'/><line x1='64.2' y1='31.6' x2='53.4' y2='27.1'/><circle cx='51.4' cy='26.3' r='.9' fill='#ecc97f' stroke='none'/><line x1='65.5' y1='29.5' x2='57.3' y2='21.3'/><circle cx='55.7' cy='19.7' r='.9' fill='#ecc97f' stroke='none'/><line x1='67.6' y1='28.2' x2='63.1' y2='17.4'/><circle cx='62.3' cy='15.4' r='.9' fill='#ecc97f' stroke='none'/><line x1='70.0' y1='27.7' x2='70.0' y2='16.0'/><circle cx='70.0' cy='13.8' r='.9' fill='#ecc97f' stroke='none'/><line x1='72.4' y1='28.2' x2='76.9' y2='17.4'/><circle cx='77.7' cy='15.4' r='.9' fill='#ecc97f' stroke='none'/><line x1='74.5' y1='29.5' x2='82.7' y2='21.3'/><circle cx='84.3' cy='19.7' r='.9' fill='#ecc97f' stroke='none'/><line x1='75.8' y1='31.6' x2='86.6' y2='27.1'/><circle cx='88.6' cy='26.3' r='.9' fill='#ecc97f' stroke='none'/></g><g stroke='#f3e3c0' stroke-width='.8' stroke-linecap='round'><line x1='121.8' y1='20.0' x2='129.0' y2='20.0'/><circle cx='130.3' cy='20.0' r='.9' fill='#f3e3c0' stroke='none'/><line x1='121.3' y1='21.9' x2='127.5' y2='25.5'/><circle cx='128.7' cy='26.2' r='.9' fill='#f3e3c0' stroke='none'/><line x1='119.9' y1='23.3' x2='123.5' y2='29.5'/><circle cx='124.2' cy='30.7' r='.9' fill='#f3e3c0' stroke='none'/><line x1='118.0' y1='23.9' x2='118.0' y2='31.0'/><circle cx='118.0' cy='32.3' r='.9' fill='#f3e3c0' stroke='none'/><line x1='116.1' y1='23.3' x2='112.5' y2='29.5'/><circle cx='111.8' cy='30.7' r='.9' fill='#f3e3c0' stroke='none'/><line x1='114.7' y1='21.9' x2='108.5' y2='25.5'/><circle cx='107.3' cy='26.2' r='.9' fill='#f3e3c0' stroke='none'/><line x1='114.2' y1='20.0' x2='107.0' y2='20.0'/><circle cx='105.7' cy='20.0' r='.9' fill='#f3e3c0' stroke='none'/><line x1='114.7' y1='18.1' x2='108.5' y2='14.5'/><circle cx='107.3' cy='13.8' r='.9' fill='#f3e3c0' stroke='none'/><line x1='116.1' y1='16.7' x2='112.5' y2='10.5'/><circle cx='111.8' cy='9.3' r='.9' fill='#f3e3c0' stroke='none'/><line x1='118.0' y1='16.1' x2='118.0' y2='9.0'/><circle cx='118.0' cy='7.7' r='.9' fill='#f3e3c0' stroke='none'/><line x1='119.9' y1='16.7' x2='123.5' y2='10.5'/><circle cx='124.2' cy='9.3' r='.9' fill='#f3e3c0' stroke='none'/><line x1='121.3' y1='18.1' x2='127.5' y2='14.5'/><circle cx='128.7' cy='13.8' r='.9' fill='#f3e3c0' stroke='none'/></g></svg>`,
};
const uri = (s) => `url("data:image/svg+xml,${encodeURIComponent(s).replace(/%2F/g, "/").replace(/%3A/g, ":").replace(/%3D/g, "=").replace(/%27/g, "'").replace(/%20/g, " ").replace(/%2C/g, ",")}")`;

let css = fs.readFileSync(path.join(here, "newyear.src.css"), "utf8");
css = css.replace(/^\/\* Store Lists · New Year's: Grand Midnight\. SOURCE:[\s\S]*?\*\/\n/, "/* Store Lists · New Year's: Grand Midnight. Built by seasons/newyear/build.mjs from newyear.src.css: edit that, not this. */\n");
for (const [k, v] of Object.entries(ART).sort((a, b) => b[0].length - a[0].length)) css = css.replaceAll(`@@${k}@@`, uri(v));
if (css.includes("@@")) throw new Error("unknown artwork: " + css.slice(css.indexOf("@@"), css.indexOf("@@") + 30));
fs.writeFileSync(path.join(root, "public", "newyear", "newyear.css"), css);
console.log(`public/newyear/newyear.css: ${css.length} bytes`);
