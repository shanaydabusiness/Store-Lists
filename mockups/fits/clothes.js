// Made-up clothes for the Fits mockups: drawings that stand in for outfit and product photos.
(() => {
  let n = 0;
  const shape = (d, c) => { const i = "g" + (++n); return `<defs><linearGradient id="${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs><path d="${d}" fill="${c}"/><path d="${d}" fill="url(#${i})"/>`; };
  const fold = (d, o = .2, w = 2) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const lit = (d, o = .22, w = 1.5) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const stitch = (d, c = "#d9a35c") => `<path d="${d}" fill="none" stroke="${c}" stroke-opacity=".75" stroke-width="1.2" stroke-dasharray="3 2.4"/>`;
  const long = "M72 22 Q100 36 128 22 L152 32 Q166 40 170 62 L186 152 Q187 160 179 162 L166 164 Q159 165 157 157 L147 104 L149 180 Q149 186 142 186 L58 186 Q51 186 51 180 L53 104 L43 157 Q41 165 34 164 L21 162 Q13 160 14 152 L30 62 Q34 40 48 32 Z";
  const G = {
    tee: c => shape("M70 24 Q100 44 130 24 L154 34 Q162 38 167 48 L184 86 Q186 92 180 95 L159 103 Q153 105 151 99 L147 88 L149 180 Q149 186 142 186 L58 186 Q51 186 51 180 L53 88 L49 99 Q47 105 41 103 L20 95 Q14 92 16 86 L33 48 Q38 38 46 34 Z", c)
      + fold("M70 24 Q100 52 130 24", .22, 3) + fold("M53 88 Q56 74 52 60M147 88 Q144 74 148 60", .16) + fold("M70 120 Q92 132 88 160M132 112 Q120 130 126 156", .08, 4) + fold("M53 178H147", .12, 1.4),
    knit: c => shape(long, c) + fold("M72 22 Q100 48 128 22", .28, 5) + fold("M53 104 Q57 84 52 66M147 104 Q143 84 148 66", .2)
      + fold("M52 174H148M17 150 L42 155M183 150 L158 155", .22, 1.6) + Array.from({ length: 16 }, (_, i) => fold(`M${56 + i * 6} 175V185`, .16, 1.2)).join("") + fold("M74 116 Q94 132 88 160M130 108 Q116 130 124 156", .09, 4),
    hoodie: c => shape(long, c) + shape("M66 26 Q70 4 100 4 Q130 4 134 26 Q128 52 100 56 Q72 52 66 26 Z", c) + `<path d="M78 24 Q82 12 100 12 Q118 12 122 24 Q116 42 100 46 Q84 42 78 24Z" fill="#000" fill-opacity=".32"/>`
      + lit("M91 48 V84M109 48 V78", .7, 2.4) + fold("M68 160 L76 126 H124 L132 160 Z", .22, 2) + fold("M53 104 Q57 84 52 66M147 104 Q143 84 148 66", .2) + fold("M52 174H148M17 150 L42 155M183 150 L158 155", .22, 2),
    jacket: (c, inner) => (inner ? shape("M74 24 H126 V178 H74 Z", inner) + fold("M78 24 Q100 50 122 24", .2, 3) : "")
      + shape("M72 20 L48 30 Q34 38 30 60 L14 150 Q13 158 21 161 L35 164 Q42 165 44 157 L54 106 L52 176 Q52 182 58 182 L88 182 Q92 182 92 176 L90 76 Z", c)
      + shape("M128 20 L152 30 Q166 38 170 60 L186 150 Q187 158 179 161 L165 164 Q158 165 156 157 L146 106 L148 176 Q148 182 142 182 L112 182 Q108 182 108 176 L110 76 Z", c)
      + shape("M72 18 L58 28 L74 66 L91 56 Z", c) + shape("M128 18 L142 28 L126 66 L109 56 Z", c) + fold("M72 18 L58 28 L74 66 L91 56 ZM128 18 L142 28 L126 66 L109 56 Z", .26, 1.6)
      + fold("M58 90 H84 V96 L71 103 L58 96 ZM116 90 H142 V96 L129 103 L116 96 Z", .26, 1.6) + fold("M53 168 H91M109 168 H147M18 144 L46 150M182 144 L154 150M66 104 L62 168M134 104 L138 168", .18, 1.6)
      + [84, 106, 128, 150].map(y => `<circle cx="114" cy="${y}" r="2.5" fill="#e6d3b0"/>`).join(""),
    puffer: (c, inner) => (inner ? shape("M76 26 H124 V176 H76 Z", inner) : "")
      + shape("M70 18 L44 30 Q28 38 24 62 L10 146 Q9 156 19 159 L36 162 Q44 163 46 154 L54 108 L50 172 Q50 180 58 180 L88 180 Q94 180 94 174 L92 30 Z", c)
      + shape("M130 18 L156 30 Q172 38 176 62 L190 146 Q191 156 181 159 L164 162 Q156 163 154 154 L146 108 L150 172 Q150 180 142 180 L112 180 Q106 180 106 174 L108 30 Z", c)
      + shape("M70 18 Q100 4 130 18 L126 38 Q100 24 74 38 Z", c)
      + fold("M52 58 Q72 66 92 58M52 86 Q72 94 92 86M52 114 Q72 122 93 114M51 142 Q72 150 93 142M108 58 Q128 66 148 58M108 86 Q128 94 148 86M107 114 Q128 122 148 114M107 142 Q128 150 149 142M24 74 Q36 82 50 78M19 102 Q32 110 46 106M14 130 Q28 138 42 134M176 74 Q164 82 150 78M181 102 Q168 110 154 106M186 130 Q172 138 158 134", .3, 2.4)
      + lit("M54 62 Q72 70 90 62M54 90 Q72 98 90 90M110 62 Q128 70 146 62M110 90 Q128 98 146 90", .16),
    polo: c => G.knit(c) + shape("M74 20 L64 30 L86 54 L100 40 Z", c) + shape("M126 20 L136 30 L114 54 L100 40 Z", c) + fold("M74 20 L64 30 L86 54 L100 40 L114 54 L136 30 L126 20M100 40V84", .3, 1.8) + [56, 68, 80].map(y => `<circle cx="100" cy="${y}" r="2" fill="#fff" fill-opacity=".6"/>`).join(""),
    jeans: c => shape("M58 10 H142 Q147 10 148 16 L160 184 Q160 190 154 190 L120 190 Q114 190 113 184 L101 74 L99 74 L87 184 Q86 190 80 190 L46 190 Q40 190 40 184 L52 16 Q53 10 58 10 Z", c)
      + fold("M54 24 H146M100 24 V74", .28, 2) + stitch("M60 26 Q62 44 52 46M140 26 Q138 44 148 46M104 26 V54 Q104 62 100 64") + stitch("M42 183 H86M114 183 H158") + `<circle cx="100" cy="17" r="3" fill="#caa56a"/>` + [66, 86, 116, 134].map(x => fold(`M${x} 9V25`, .35, 3)).join("") + lit("M70 70 L62 150M130 70 L138 150", .13, 9),
    pants: c => shape("M60 10 H140 Q145 10 146 16 L158 184 Q158 190 152 190 L120 190 Q114 190 113 184 L101 72 L99 72 L87 184 Q86 190 80 190 L48 190 Q42 190 42 184 L54 16 Q55 10 60 10 Z", c)
      + fold("M56 23 H144M100 23 V72", .24, 1.8) + fold("M76 24 L66 184M124 24 L134 184", .22, 1.8) + fold("M60 26 L56 54M140 26 L144 54", .22, 1.8) + `<rect x="97" y="13" width="7" height="5" rx="1.5" fill="#000" fill-opacity=".3"/>`,
    shorts: c => shape("M54 30 H146 Q151 30 152 36 L168 142 Q168 148 162 149 L118 154 Q112 154 111 148 L101 92 L99 92 L89 148 Q88 154 82 154 L38 149 Q32 148 32 142 L48 36 Q49 30 54 30 Z", c)
      + fold("M50 46 H150M100 46 V92", .24, 2) + lit("M94 40 L90 66M106 40 L110 66", .7, 2.4) + fold("M56 50 L46 84M144 50 L154 84", .22),
    sneakers: (c, sole = "#f4f1ea", mark = "#8b9099") => [[0, 0], [14, 72]].map(([x, y]) => `<g transform="translate(${x} ${y})">` + shape("M14 78 Q8 50 18 34 Q24 28 34 32 Q46 40 60 32 Q66 28 72 34 Q96 60 132 64 Q160 68 164 84 L164 92 L14 92 Z", c)
      + `<path d="M12 88 H166 Q170 88 169 95 Q167 104 156 104 H22 Q11 104 11 95 Z" fill="${sole}"/>` + fold("M12 95 H169", .16, 1.4) + fold("M66 40 L84 34M76 49 L94 43M88 57 L104 51", .5, 2.6) + `<path d="M46 80 Q70 84 104 64 L96 82 Z" fill="${mark}"/>` + fold("M132 64 Q126 76 130 88M18 44 Q28 50 34 64", .22) + `</g>`).join(""),
    boots: c => [[0, 0], [82, 10]].map(([x, y]) => `<g transform="translate(${x} ${y})">` + shape("M22 14 H70 Q74 14 74 20 L72 98 Q74 112 94 122 Q108 130 108 146 L108 152 H20 L20 20 Q20 14 22 14 Z", c)
      + `<path d="M18 152 H110 V160 Q110 163 106 163 H50 V168 H18 Z" fill="#241b16"/>` + `<path d="M50 44 L60 44 L57 98 L44 98 Z" fill="#000" fill-opacity=".34"/>` + fold("M72 98 Q58 112 30 112", .25) + lit("M80 126 Q94 130 99 142", .35, 3) + fold("M40 14 V4 H52 V14", .6, 3) + `</g>`).join(""),
    loafers: c => [[30, 8], [104, 8]].map(([x]) => `<g transform="translate(${x} 8)">` + shape("M8 60 Q4 10 34 6 Q64 10 60 60 Q58 100 56 150 Q54 182 34 182 Q14 182 12 150 Q10 100 8 60 Z", c)
      + `<path d="M16 100 Q34 82 52 100 L49 152 Q46 172 34 172 Q22 172 19 152 Z" fill="#20160f"/>` + fold("M9 74 Q34 60 59 74 L58 90 Q34 74 10 90 Z", .4, 2) + lit("M20 26 Q30 14 44 18", .4, 3) + `</g>`).join(""),
    cap: c => shape("M34 104 Q34 40 100 38 Q166 40 166 104 Q100 88 34 104 Z", c) + shape("M30 106 Q100 86 170 106 Q184 136 162 146 Q100 122 38 146 Q16 136 30 106 Z", c) + fold("M100 38 V94M66 46 Q58 68 60 97M134 46 Q142 68 140 97M34 106 Q100 88 166 106", .24) + `<circle cx="100" cy="38" r="4" fill="${c}"/><rect x="88" y="62" width="24" height="16" rx="4" fill="#fff" fill-opacity=".75"/>`,
    beanie: c => shape("M40 118 Q36 34 100 32 Q164 34 160 118 Z", c) + shape("M32 112 Q100 98 168 112 L166 150 Q100 138 34 150 Z", c) + Array.from({ length: 13 }, (_, i) => fold(`M${42 + i * 9.6} 112V146`, .2, 2)).join("") + fold("M70 44 Q58 74 60 106M100 34 V102M130 44 Q142 74 140 106", .18),
    shades: c => `<path d="M26 78 Q24 70 34 70 H84 Q92 70 92 80 Q92 118 60 118 Q30 118 26 78ZM174 78 Q176 70 166 70 H116 Q108 70 108 80 Q108 118 140 118 Q170 118 174 78Z" fill="#1b2a24" stroke="${c}" stroke-width="8"/>` + `<path d="M90 80 Q100 72 110 80" fill="none" stroke="${c}" stroke-width="7"/><path d="M26 74 L10 60M174 74 L190 60" stroke="${c}" stroke-width="8" stroke-linecap="round"/>` + lit("M40 84 L56 80M124 84 L140 80", .4, 4),
    belt: c => `<circle cx="100" cy="100" r="60" fill="none" stroke="${c}" stroke-width="20"/><circle cx="100" cy="100" r="69" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/><rect x="82" y="146" width="36" height="28" rx="5" fill="none" stroke="#cfd2d6" stroke-width="6"/>`,
  };
  const wrap = (inner, vb, bg, extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${bg}${inner}${extra}</svg>`;
  // One product on a plain light background
  window.product = (type, c, ...rest) => wrap(`<g transform="translate(20 20) scale(.8)" filter="drop-shadow(0 4px 5px rgba(0,0,0,.2))">${G[type](c, ...rest)}</g>`, "200 200", `<rect width="200" height="200" fill="#eceae6"/>`);
  // A flat-lay "photo". parts: [type, colours[], x, y, scale, turn]
  window.flatlay = (bg, parts) => {
    const i = "b" + (++n);
    return wrap(parts.map(([t, c, x, y, s, r = 0]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-100 -100)" style="filter:drop-shadow(3px 7px 7px rgba(0,0,0,.3))">${G[t](...c)}</g>`).join(""), "300 400",
      `<defs><radialGradient id="${i}" cx=".3" cy=".15" r="1.1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient></defs><rect width="300" height="400" fill="${bg}"/>${bg2(bg)}<rect width="300" height="400" fill="url(#${i})"/>`);
  };
  const bg2 = bg => /^#(b|a|9)/.test(bg) ? [0, 1, 2, 3, 4].map(k => `<path d="M${k * 64 + 20} 0V400" stroke="#000" stroke-opacity=".1" stroke-width="1.5"/>`).join("") : "";
})();
