// Store Lists: Christmas decorations. applyXmas(root, "a" | "b" | "c")
// Everything it adds is decoration: aria-hidden and never takes a tap.
(function () {
  const deer = (x, y, cls) => `
<g transform="translate(${x} ${y})"><g class="xmas-deer ${cls}">
  <path class="ink-s" d="M65 14 C63 7 59 3 53 1 M61 8 L55 9 M60 5 L59 -1 M70 14 C72 6 76 3 83 2 M74 7 L79 9 M75 5 L77 -1" stroke="#d9b98c" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <path class="ink-s" d="M52 46 L64 53 L71 51 M48 48 L57 59 L64 59 M25 45 L13 52 L6 50 M29 47 L19 58 L12 59" stroke="#6e4127" stroke-width="4.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="ink" d="M16 36 l-8 -5 l3 8 z" fill="#c79a6b"/>
  <ellipse class="ink" cx="38" cy="40" rx="24" ry="11" fill="#8a5634"/>
  <ellipse class="ink" cx="38" cy="45" rx="15" ry="5" fill="#b9875a"/>
  <path class="ink" d="M48 36 L60 17 L71 20 L60 44 Z" fill="#8a5634"/>
  <ellipse class="ink" cx="67" cy="19" rx="9" ry="6.5" fill="#8a5634"/>
  <path class="ink" d="M61 14 l-8 -4 l5 7 z" fill="#6e4127"/>
  <ellipse class="ink" cx="76" cy="22" rx="6" ry="4.2" fill="#a06a43"/>
  <circle class="ink" cx="81.5" cy="21" r="2.1" fill="#3a2418"/>
  <circle class="ink" cx="69" cy="17" r="1.4" fill="#1b0f08"/>
  <path class="ink-s" d="M51 35 Q56 40 61 36" stroke="#c1121f" stroke-width="4" fill="none" stroke-linecap="round"/>
  <circle class="ink" cx="56" cy="40.5" r="2.8" fill="#ffd166"/>
  <path class="ink-s" d="M43 30 Q46 40 43 51" stroke="#c1121f" stroke-width="3" fill="none"/>
</g></g>`;

  const sleigh = `
<g transform="translate(0 6)">
  <path class="ink" d="M18 30 C12 16 26 8 38 12 C44 4 58 6 60 18 C66 22 64 46 56 50 L24 50 C16 46 14 38 18 30 Z" fill="#7a4b2a"/>
  <rect class="ink" x="26" y="6" width="14" height="12" rx="2" fill="#2fae66"/><path class="ink-s" d="M33 6 V18 M26 12 H40" stroke="#ffd166" stroke-width="2"/>
  <rect class="ink" x="42" y="2" width="12" height="13" rx="2" fill="#d1343f" transform="rotate(10 48 8)"/><path class="ink-s" d="M49 2 L47 15" stroke="#fff" stroke-width="2"/>
  <path class="ink" d="M64 64 C62 46 66 32 80 30 C92 29 98 40 98 64 Z" fill="#d1343f"/>
  <rect class="ink" x="64" y="50" width="34" height="5" fill="#2b1a10"/>
  <g class="xmas-wave"><path class="ink-s" d="M92 40 L104 24" stroke="#d1343f" stroke-width="7" stroke-linecap="round"/><circle class="ink" cx="106" cy="21" r="4.5" fill="#2fae66"/><path class="ink-s" d="M99 31 l4 3" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>
  <circle class="ink" cx="80" cy="22" r="9" fill="#f5c6a5"/>
  <path class="ink" d="M70 22 C70 36 76 42 80 42 C84 42 90 36 90 22 C86 27 74 27 70 22 Z" fill="#fff"/>
  <path class="ink" d="M70 16 C72 6 80 2 88 4 C94 5 98 10 99 16 L95 17 C93 13 91 12 89 12 C91 14 91 16 91 17 Z" fill="#d1343f"/>
  <rect class="ink" x="68" y="14" width="25" height="6" rx="3" fill="#fff"/>
  <circle class="ink" cx="98" cy="18" r="4" fill="#fff"/>
  <circle class="ink" cx="83" cy="22" r="1.2" fill="#2b1a10"/>
  <path class="ink" d="M8 50 C6 74 22 80 40 80 L112 80 C128 80 134 68 134 52 C134 44 140 40 146 42 C140 34 128 36 126 46 L122 56 L26 56 C18 56 14 52 14 46 Z" fill="#c1121f"/>
  <path class="ink-s" d="M12 58 C14 72 24 76 40 76 L112 76 C124 76 130 68 131 56" stroke="#ffd166" stroke-width="3" fill="none"/>
  <path class="ink-s" d="M40 80 V92 M104 80 V92 M2 92 H120 C136 92 146 86 146 76 C146 70 140 68 137 72" stroke="#ffd166" stroke-width="3.6" fill="none" stroke-linecap="round"/>
</g>`;

  const sparks = [[-14, 74, 2.4], [-30, 84, 1.8], [-44, 70, 2], [-58, 88, 1.5], [-6, 92, 1.6], [-72, 76, 1.3], [-22, 62, 1.4]]
    .map(([x, y, r]) => `<circle class="xmas-spark" cx="${x}" cy="${y}" r="${r}" fill="#ffe7a3"/>`).join("");

  const team = () => `<svg viewBox="-80 -8 520 118" aria-hidden="true">
  <path class="ink-s" d="M140 62 Q168 70 196 60 Q240 52 286 50 Q330 44 376 40" stroke="#ffd166" stroke-width="1.6" fill="none"/>
  ${sparks}${sleigh}${deer(160, 20, "d1")}${deer(250, 12, "d2")}${deer(340, 4, "d3")}
</svg>`;

  const flight = (cls) => `<div class="xmas-flight ${cls}"><div class="xmas-lane"><div class="xmas-team"><div class="xmas-bob">${team()}</div></div></div></div>`;

  const hat = `<svg class="xmas-hat" viewBox="0 0 40 32" aria-hidden="true"><path d="M5 24 C6 13 13 5 22 4 C29 3 34 7 37 15 L33 17 C31 12 28 10 25 11 C29 15 32 19 34 24 Z" fill="#d62839"/><circle cx="35" cy="17" r="4.2" fill="#fff"/><rect x="2" y="21" width="34" height="8" rx="4" fill="#fff"/></svg>`;

  const holly = `<svg class="xmas-holly" viewBox="0 0 44 30" aria-hidden="true"><path d="M22 16 C16 4 6 2 1 6 C4 8 3 11 6 12 C5 15 8 17 9 19 C13 17 18 19 22 16 Z" fill="#1f8a4c"/><path d="M22 16 C28 4 38 2 43 6 C40 8 41 11 38 12 C39 15 36 17 35 19 C31 17 26 19 22 16 Z" fill="#2fae66"/><path d="M22 16 C16 10 10 7 4 6 M22 16 C28 10 34 7 40 6" stroke="#145c33" stroke-width="1" fill="none"/><circle cx="18" cy="20" r="4" fill="#e23b46"/><circle cx="26" cy="20" r="4" fill="#d1343f"/><circle cx="22" cy="25" r="4" fill="#ff5c66"/><circle cx="17" cy="19" r="1.2" fill="#fff" opacity=".7"/></svg>`;

  const bow = `<svg class="xmas-bow" viewBox="0 0 52 30" aria-hidden="true"><path d="M26 18 C14 2 2 4 4 14 C5 22 16 22 26 18 Z" fill="#ffd877"/><path d="M26 18 C38 2 50 4 48 14 C47 22 36 22 26 18 Z" fill="#f2c14e"/><path d="M26 18 L18 30 L22 30 L26 22 L30 30 L34 30 Z" fill="#e9b949"/><circle cx="26" cy="17" r="5" fill="#e9b949"/><path d="M8 12 C12 9 18 11 22 16" stroke="#c99a2e" stroke-width="1.2" fill="none"/></svg>`;

  const tree = `<svg class="xmas-tree" viewBox="0 0 132 176" aria-hidden="true">
  <rect x="58" y="146" width="16" height="18" rx="2" fill="#6e4127"/>
  <rect x="20" y="150" width="26" height="22" rx="3" fill="#d1343f"/><path d="M33 150 V172 M20 160 H46" stroke="#ffd166" stroke-width="3"/>
  <rect x="86" y="154" width="24" height="18" rx="3" fill="#3d8bd9"/><path d="M98 154 V172 M86 163 H110" stroke="#fff" stroke-width="3"/>
  <path d="M66 18 L112 150 H20 Z" fill="#1a6b40"/>
  <path d="M66 18 L104 108 H28 Z" fill="#1f7a4a"/>
  <path d="M66 18 L94 70 H38 Z" fill="#259155"/>
  <path d="M30 104 Q66 124 102 98 M40 68 Q66 82 92 64 M26 142 Q66 160 108 136" stroke="#ffd166" stroke-width="2.4" fill="none" opacity=".9"/>
  <circle class="lt" cx="48" cy="84" r="5" fill="#ff4d5a"/><circle class="lt" cx="84" cy="90" r="5" fill="#ffd166"/>
  <circle class="lt" cx="62" cy="58" r="4.5" fill="#6fb7ff"/><circle class="lt" cx="40" cy="126" r="5.5" fill="#ffd166"/>
  <circle class="lt" cx="74" cy="118" r="5.5" fill="#ff4d5a"/><circle class="lt" cx="96" cy="132" r="5" fill="#fff"/>
  <circle class="lt" cx="58" cy="100" r="4" fill="#fff"/><circle class="lt" cx="30" cy="140" r="4" fill="#6fb7ff"/>
  <path class="star" d="M66 2 L70.5 12 L81 12.5 L72.8 19 L75.6 29 L66 23.2 L56.4 29 L59.2 19 L51 12.5 L61.5 12 Z" fill="#ffd166"/>
</svg>`;

  const orn = (left, len, r, color, cap = "#d9d9de") => `<svg class="xmas-orn" style="left:${left}" width="${r * 2 + 4}" height="${len + r * 2 + 6}" viewBox="0 0 ${r * 2 + 4} ${len + r * 2 + 6}"><path d="M${r + 2} 0 V${len}" stroke="#c9c9cf" stroke-width="1.2"/><rect x="${r - 2}" y="${len - 1}" width="8" height="6" rx="1.5" fill="${cap}"/><circle cx="${r + 2}" cy="${len + r + 4}" r="${r}" fill="${color}"/><ellipse cx="${r - r / 3 + 2}" cy="${len + r - r / 3 + 4}" rx="${r / 3.2}" ry="${r / 2.4}" fill="#fff" opacity=".45"/><path d="M${2 + r * 0.25} ${len + r + 4} H${r * 1.75 + 2}" stroke="#ffd166" stroke-width="2" opacity=".8"/></svg>`;

  const santa = `<svg class="xmas-santa" viewBox="0 0 128 170" aria-hidden="true">
  <path d="M10 170 C10 120 30 98 64 98 C98 98 118 120 118 170 Z" fill="#d1343f"/>
  <rect x="58" y="98" width="12" height="72" fill="#fff"/>
  <g class="xmas-wave"><path d="M22 118 L4 76" stroke="#d1343f" stroke-width="16" stroke-linecap="round"/><path d="M8 88 l-8 -3" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="3" cy="70" r="9" fill="#1f8a4c"/></g>
  <circle cx="64" cy="64" r="26" fill="#f5c6a5"/>
  <path d="M36 64 C36 104 54 118 64 118 C74 118 92 104 92 64 C82 76 46 76 36 64 Z" fill="#fff"/>
  <path d="M50 78 C56 72 62 76 64 78 C66 76 72 72 78 78 C72 82 66 80 64 80 C62 80 56 82 50 78 Z" fill="#f1f1f1"/>
  <circle cx="54" cy="60" r="3" fill="#2b1a10"/><circle cx="74" cy="60" r="3" fill="#2b1a10"/>
  <circle cx="64" cy="68" r="5" fill="#ef9a8a"/>
  <path d="M34 50 C36 22 54 10 72 12 C90 14 104 26 112 48 L100 52 C98 40 92 34 86 34 C92 40 94 46 94 50 Z" fill="#d1343f"/>
  <rect x="32" y="44" width="64" height="13" rx="6.5" fill="#fff"/>
  <circle cx="110" cy="52" r="9" fill="#fff"/>
</svg>`;

  window.applyXmas = function applyXmas(root, theme) {
    root.classList.add("xmas", "xmas-" + theme);
    const fx = document.createElement("div");
    fx.className = "xmas-fx"; fx.setAttribute("aria-hidden", "true");
    let fxHtml = "";
    if (theme === "a") fxHtml = flight("f1") + `<div class="xmas-snow s1"></div><div class="xmas-snow s2"></div><div class="xmas-snow s3"></div>`;
    if (theme === "b") fxHtml = flight("f1") + `<div class="xmas-snow s1"></div><div class="xmas-snow s2"></div><div class="xmas-snow s3"></div>`;
    if (theme === "c") fxHtml = flight("f1") + flight("f2") + `<div class="xmas-snow s1"></div><div class="xmas-snow s2"></div><div class="xmas-snow s3"></div>` + santa + `<div class="xmas-pile"></div>`;
    fx.innerHTML = fxHtml;
    root.appendChild(fx);

    // Sky sits behind everything (Silent Night)
    if (theme === "b") {
      const sky = document.createElement("div");
      sky.className = "xmas-sky"; sky.setAttribute("aria-hidden", "true");
      let trees = "", seed = 7;
      const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
      for (let x = 10; x < 1440; x += 26 + rnd() * 40) {
        const h = 30 + rnd() * 46, w = h * 0.42, base = 104 - Math.sin(x / 230) * 14;
        trees += `<path d="M${x.toFixed(0)} ${(base - h).toFixed(0)} L${(x + w).toFixed(0)} ${base.toFixed(0)} H${(x - w).toFixed(0)} Z" fill="#0a1628"/>`;
      }
      sky.innerHTML = `<div class="xmas-stars"></div><div class="xmas-moon"></div><svg class="xmas-hills" viewBox="0 0 1440 120" preserveAspectRatio="xMidYMax slice"><path d="M0 70 C200 40 360 96 560 78 C760 60 900 30 1100 58 C1260 80 1360 60 1440 52 V120 H0 Z" fill="#162c52"/>${trees}<path d="M0 104 C240 88 420 118 720 104 C980 92 1180 116 1440 98 V120 H0 Z" fill="#dfe9f5"/><path d="M0 112 C300 104 520 120 760 112 C1020 104 1220 120 1440 110 V120 H0 Z" fill="#c7d6ea"/></svg>`;
      root.insertBefore(sky, root.firstChild);
      const stats = root.querySelector("#stats");
      if (stats) sky.style.height = Math.round(stats.getBoundingClientRect().top - root.getBoundingClientRect().top + 26) + "px";
    }

    const mark = root.querySelector(".brand-mark");
    if (mark) mark.insertAdjacentHTML("beforeend", hat);

    if (theme === "a" || theme === "c") {
      const bar = root.querySelector(".bar");
      bar.insertAdjacentHTML("beforeend", `<div class="xmas-lights" aria-hidden="true">${"<i></i>".repeat(44)}</div>`);
    }

    const h1 = root.querySelector("#view-orders h1");
    if (h1 && theme === "a") h1.insertAdjacentHTML("beforeend", holly);

    const today = root.querySelector("#today");
    if (today && !today.querySelector(".xmas-count")) {
      const d = new Date(), xmas = new Date(d.getFullYear(), 11, 25);
      const n = Math.round((xmas - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
      if (n > 0) today.insertAdjacentHTML("beforeend", ` · <span class="xmas-count">${n} sleeps till Christmas</span>`);
    }

    const listEyebrow = root.querySelector(".stores-hero .eyebrow");
    if (listEyebrow) listEyebrow.textContent = "The Nice List";

    if (theme === "c") {
      root.querySelectorAll(".stat").forEach(s => s.insertAdjacentHTML("beforeend", bow));
      const hero = root.querySelector("#view-orders .hero");
      if (hero) hero.insertAdjacentHTML("beforeend", tree);
      const orns = document.createElement("div");
      orns.className = "xmas-orns"; orns.setAttribute("aria-hidden", "true");
      orns.innerHTML = orn("3%", 46, 12, "#d1343f") + orn("7.5%", 78, 9, "#ffd166") + orn("91%", 64, 13, "#2fae66") + orn("96%", 34, 9, "#3d8bd9");
      root.appendChild(orns);
    }
  };
})();
