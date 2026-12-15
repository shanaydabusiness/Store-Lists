/* Candy-cane page headings.
   XK.candy(root, variant): "control" | "classic" | "glossy" | "snow" | "frost"
   The heading keeps its real text (made transparent, so it still reads, selects and scales); an SVG copy of the
   same words, in the same font at the same place, is drawn over it. A height map made by blurring the letter
   shapes bends the stripes as if they wrapped round each stroke and drives the lighting (gloss, shade, the
   icy edge), so nothing is a flat repeating stripe. Orders and Up Next take the whole word; "Where to shop."
   keeps "Where to" white and dresses "shop." only. */
(function () {
  const { f1, f2 } = XK;
  const TARGETS = ["#view-orders .hero h1", "#view-next .hero h1", "#view-stores .stores-hero h1 .gradtext"];
  const RED = "#b3162f", RED_D = "#8c0f24", IVORY = "#f7f0e3", PINK = "#e3a1a6";

  function textRect(el) {
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const rects = [...rg.getClientRects()].filter((r) => r.width > 0);
    if (!rects.length) return null;
    const L = Math.min(...rects.map((r) => r.left)), T = Math.min(...rects.map((r) => r.top)), R = Math.max(...rects.map((r) => r.right)), B = Math.max(...rects.map((r) => r.bottom));
    return { left: L, top: T, width: R - L, height: B - T };
  }

  function reset(root) {
    root.querySelectorAll(".n-candy").forEach((s) => s.remove());
    root.querySelectorAll("[data-candy]").forEach((el) => { el.removeAttribute("data-candy"); el.style.removeProperty("color"); el.style.removeProperty("-webkit-text-fill-color"); el.style.removeProperty("text-shadow"); el.style.removeProperty("background"); });
    root.classList.remove("xk-candy-on");
  }

  // more = true: only decorate headings that became visible since (a view shown for the first time)
  XK.candy = function (root, variant, more) {
    if (!more) reset(root);
    if (!variant || variant === "control") return;
    root.classList.add("xk-candy-on");
    TARGETS.forEach((sel, n) => {
      const el = root.querySelector(sel);
      if (!el || !el.offsetParent || el.hasAttribute("data-candy")) return;
      const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), text = el.textContent.trim();
      const rect = textRect(el);
      if (!rect) return;
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = ctx.measureText(text), asc = m.fontBoundingBoxAscent || fs * 0.93;
      const pad = Math.round(fs * 0.35), W = Math.ceil(rect.width + pad * 2), H = Math.ceil(rect.height + pad * 2);
      const base = pad + asc, id = "cn" + n + variant[0];
      const font = `font-family:${cs.fontFamily.replace(/"/g, "'")};font-size:${cs.fontSize};font-weight:${cs.fontWeight};letter-spacing:${cs.letterSpacing}`;
      const T = (attrs) => `<text x="${pad}" y="${f1(base)}" style="${font}" ${attrs}>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`;
      const P = fs * 0.36, blur = fs * 0.05;
      // stripes: a broad red, a thin pink pinstripe beside it, ivory between; slanted like a cane's twist
      const stripes = `<pattern id="${id}p" patternUnits="userSpaceOnUse" width="${f1(P)}" height="${f1(P)}" patternTransform="rotate(-38)">
        <rect width="${f1(P)}" height="${f1(P)}" fill="${IVORY}"/><rect width="${f1(P * 0.4)}" height="${f1(P)}" fill="${RED}"/>
        <rect x="${f1(P * 0.4)}" width="${f1(P * 0.035)}" height="${f1(P)}" fill="${RED_D}" opacity=".5"/>
        <rect x="${f1(P * 0.62)}" width="${f1(P * 0.06)}" height="${f1(P)}" fill="${PINK}"/></pattern>`;
      // the height map, as colour for the displacement and as alpha for the lights
      const height = `<feGaussianBlur in="SourceAlpha" stdDeviation="${f2(blur)}" result="b"/>
        <feColorMatrix in="b" type="matrix" values="0 0 0 1 0  0 0 0 1 0  0 0 0 0 0  0 0 0 0 1" result="h"/>`;
      const wrap = (k) => `<feDisplacementMap in="SourceGraphic" in2="h" scale="${f2(fs * k)}" xChannelSelector="R" yChannelSelector="G" result="d"/><feComposite in="d" in2="SourceAlpha" operator="in" result="dc"/>`;
      const shade = (el2, k) => `<feDiffuseLighting in="b" surfaceScale="${f2(fs * k)}" diffuseConstant="1" lighting-color="#fff" result="dl"><feDistantLight azimuth="235" elevation="${el2}"/></feDiffuseLighting>
        <feComponentTransfer in="dl" result="dl2"><feFuncR type="linear" slope="1.25" intercept="-.02"/><feFuncG type="linear" slope="1.25" intercept="-.02"/><feFuncB type="linear" slope="1.25" intercept="-.02"/></feComponentTransfer>
        <feBlend in="dc" in2="dl2" mode="multiply" result="sh"/>`;
      const gloss = (exp, c, k, col) => `<feSpecularLighting in="b" surfaceScale="${f2(fs * k)}" specularConstant="${c}" specularExponent="${exp}" lighting-color="${col}" result="sp"><feDistantLight azimuth="225" elevation="42"/></feSpecularLighting>
        <feComposite in="sp" in2="SourceAlpha" operator="in" result="spc"/>`;
      const inner = `<feOffset in="SourceAlpha" dx="${f2(-fs * 0.02)}" dy="${f2(-fs * 0.03)}" result="io"/><feComposite in="SourceAlpha" in2="io" operator="out" result="ib"/>
        <feGaussianBlur in="ib" stdDeviation="${f2(fs * 0.02)}" result="ibb"/><feFlood flood-color="#4a0614" flood-opacity=".55"/><feComposite in2="ibb" operator="in"/><feComposite in2="SourceAlpha" operator="in" result="ish"/>`;
      let defs = stripes, body = "", extra = "";
      if (variant === "classic") {
        // clean twist, a soft roundness, no gloss
        defs += `<filter id="${id}f" x="-5%" y="-10%" width="110%" height="120%" color-interpolation-filters="sRGB">${height}${wrap(0.07)}${shade(62, 0.035)}${inner}<feComposite in="sh" in2="SourceAlpha" operator="in" result="shc"/><feMerge><feMergeNode in="shc"/><feMergeNode in="ish"/></feMerge></filter>`;
        body = T(`fill="url(#${id}p)" filter="url(#${id}f)"`);
      } else if (variant === "glossy" || variant === "snow") {
        // hard candy: the stripes wrap the strokes, a curved specular highlight runs along the top of each, shade underneath
        defs += `<filter id="${id}f" x="-5%" y="-10%" width="110%" height="120%" color-interpolation-filters="sRGB">${height}${wrap(0.1)}${shade(55, 0.06)}${gloss(30, 1, 0.06, "#fff6ec")}${inner}
          <feComposite in="sh" in2="SourceAlpha" operator="in" result="shc"/><feComposite in="shc" in2="spc" operator="arithmetic" k2="1" k3=".75" result="g"/><feComposite in="g" in2="SourceAlpha" operator="in" result="gc"/><feMerge><feMergeNode in="gc"/><feMergeNode in="ish"/></feMerge></filter>`;
        body = T(`fill="url(#${id}p)" filter="url(#${id}f)"`);
      } else if (variant === "frost") {
        // warm ivory letters inside a twisted candy rim; the rim is glossy, the ivory has a cool, icy sheen
        defs += `<linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbf3"/><stop offset=".55" stop-color="#f5ecdd"/><stop offset="1" stop-color="#e6d9c3"/></linearGradient>
          <filter id="${id}f" x="-8%" y="-15%" width="116%" height="130%" color-interpolation-filters="sRGB">${height}${wrap(0)}${shade(52, 0.05)}${gloss(28, 1, 0.05, "#fff6ec")}
          <feComposite in="sh" in2="SourceAlpha" operator="in" result="shc"/><feComposite in="shc" in2="spc" operator="arithmetic" k2="1" k3=".3"/><feComposite in2="SourceAlpha" operator="in"/></filter>
          <filter id="${id}j" x="-8%" y="-15%" width="116%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${f2(fs * 0.03)}" result="b"/>
          <feSpecularLighting in="b" surfaceScale="${f2(fs * 0.035)}" specularConstant=".75" specularExponent="22" lighting-color="#dfeaff" result="sp"><feDistantLight azimuth="225" elevation="48"/></feSpecularLighting>
          <feComposite in="sp" in2="SourceAlpha" operator="in" result="spc"/>
          <feOffset in="SourceAlpha" dy="${f2(fs * 0.025)}" result="io"/><feComposite in="SourceAlpha" in2="io" operator="out" result="ib"/><feGaussianBlur in="ib" stdDeviation="${f2(fs * 0.012)}" result="ibb"/>
          <feFlood flood-color="#ffffff"/><feComposite in2="ibb" operator="in" result="rimw"/>
          <feOffset in="SourceAlpha" dy="${f2(-fs * 0.03)}" result="io2"/><feComposite in="SourceAlpha" in2="io2" operator="out" result="ib2"/><feGaussianBlur in="ib2" stdDeviation="${f2(fs * 0.02)}" result="ib2b"/>
          <feFlood flood-color="#a68e6c" flood-opacity=".55"/><feComposite in2="ib2b" operator="in" result="sh2"/>
          <feComposite in="SourceGraphic" in2="spc" operator="arithmetic" k2="1" k3=".55" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="sh2"/><feMergeNode in="rimw"/></feMerge><feComposite in2="SourceAlpha" operator="in"/></filter>`;
        body = T(`fill="none" stroke="url(#${id}p)" stroke-width="${f2(fs * 0.075)}" stroke-linejoin="round" filter="url(#${id}f)"`) + T(`fill="url(#${id}i)" filter="url(#${id}j)"`);
        // frost crystals on the rim: tiny cool glints
        extra += `<g class="n-cglints">${Array.from({ length: 6 }, (_, i) => `<circle class="n-cgl" cx="${f1(pad + (rect.width * (i + 0.5)) / 6)}" cy="${f1(base - fs * (0.55 + 0.15 * Math.sin(i * 2.3)))}" r="${f2(fs * 0.018)}" fill="#f3f8ff" style="animation-delay:${f2(-i * 1.7)}s"/>`).join("")}</g>`;
      }
      // a soft contact shadow under the word, so it sits in front of the sky
      const shadow = `<filter id="${id}s" x="-10%" y="-20%" width="120%" height="150%"><feGaussianBlur stdDeviation="${f2(fs * 0.05)}"/></filter>`;
      defs += shadow;
      const under = T(`fill="#02060f" opacity=".6" filter="url(#${id}s)" transform="translate(0 ${f2(fs * 0.05)})"`) + (variant === "frost" ? T(`fill="none" stroke="#02060f" stroke-width="${f2(fs * 0.11)}" opacity=".35" filter="url(#${id}s)" transform="translate(0 ${f2(fs * 0.05)})"`) : "");
      // the occasional glint: a soft band of light that crosses the candy, masked to the letters
      if (variant !== "classic") {
        defs += `<mask id="${id}m"><rect width="${W}" height="${H}" fill="#000"/>${T(`fill="#fff"${variant === "frost" ? ` stroke="#fff" stroke-width="${f2(fs * 0.11)}" stroke-linejoin="round"` : ""}`)}</mask>
          <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
        extra += `<g mask="url(#${id}m)"><rect class="n-glint n-glint${n}" x="${f1(-fs * 0.9)}" y="0" width="${f1(fs * 0.6)}" height="${H}" fill="url(#${id}g)" transform="skewX(-20)"/></g>`;
      }
      // snow resting on the tops of some letters, in slices that can fall separately
      if (variant === "snow") {
        defs += `<filter id="${id}w" x="-5%" y="-40%" width="110%" height="160%" color-interpolation-filters="sRGB">
          <feOffset in="SourceAlpha" dy="${f2(fs * 0.05)}" result="o"/><feComposite in="SourceAlpha" in2="o" operator="out" result="top"/>
          <feTurbulence type="fractalNoise" baseFrequency="${f2(1.6 / fs)} ${f2(2.4 / fs)}" numOctaves="2" seed="${7 + n}" result="nz"/>
          <feColorMatrix in="nz" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4 0 0 0 -1.85" result="na"/>
          <feComposite in="top" in2="na" operator="in" result="sel"/><feOffset in="sel" dy="${f2(-fs * 0.022)}" result="up"/>
          <feGaussianBlur in="up" stdDeviation="${f2(fs * 0.016)}" result="bl"/>
          <feComponentTransfer in="bl" result="cap"><feFuncA type="linear" slope="4.5" intercept="-1.1"/></feComponentTransfer>
          <feFlood flood-color="#f5f8fd"/><feComposite in2="cap" operator="in" result="w"/>
          <feOffset in="cap" dy="${f2(-fs * 0.011)}" result="co"/><feComposite in="cap" in2="co" operator="out" result="rim"/>
          <feFlood flood-color="#c4d1e6"/><feComposite in2="rim" operator="in" result="sh"/>
          <feOffset in="cap" dy="${f2(fs * 0.022)}" result="cso"/><feGaussianBlur in="cso" stdDeviation="${f2(fs * 0.012)}" result="csb"/><feComposite in="csb" in2="cap" operator="out" result="cs1"/>
          <feFlood flood-color="#3a0812" flood-opacity=".45"/><feComposite in2="cs1" operator="in" result="cs"/>
          <feOffset in="cap" dy="${f2(fs * 0.012)}" result="cd"/><feComposite in="cap" in2="cd" operator="out" result="hi"/>
          <feFlood flood-color="#ffffff"/><feComposite in2="hi" operator="in" result="h2"/>
          <feMerge><feMergeNode in="cs"/><feMergeNode in="w"/><feMergeNode in="sh"/><feMergeNode in="h2"/></feMerge></filter>`;
        const k = 5;
        for (let i = 0; i < k; i++) {
          const x0 = pad + (rect.width * i) / k - 2, x1 = pad + (rect.width * (i + 1)) / k + 2;
          defs += `<clipPath id="${id}c${i}"><rect x="${f1(x0)}" y="0" width="${f1(x1 - x0)}" height="${H}"/></clipPath>`;
          extra += `<g class="n-hsnow n-hs${i}" clip-path="url(#${id}c${i})"><g class="n-hsfall">${T(`fill="#000" filter="url(#${id}w)"`)}</g></g>`;
        }
      }
      const svg = `<svg class="n-candy n-candy-${variant}" aria-hidden="true" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="left:${f1(rect.left - el.getBoundingClientRect().left - pad)}px;top:${f1(rect.top - el.getBoundingClientRect().top - pad)}px"><defs>${defs}</defs>${under}${body}${extra}</svg>`;
      el.setAttribute("data-candy", variant);
      el.style.color = "transparent";
      el.style.setProperty("-webkit-text-fill-color", "transparent");
      el.style.textShadow = "none";
      if (el.classList.contains("gradtext")) el.style.background = "none";
      el.insertAdjacentHTML("beforeend", svg);
    });
    // tap or click the snowy heading: a few deposits slide off, the rest stay; they settle back a while later
    if (!root.__candyWired) {
      root.__candyWired = true;
      root.addEventListener("click", (e) => {
        const h = e.target.closest && e.target.closest('[data-candy="snow"]');
        if (!h) return;
        const s = h.querySelector(".n-candy");
        const slices = [...s.querySelectorAll(".n-hsnow:not(.fall)")];
        if (!slices.length) { s.querySelectorAll(".n-hsnow").forEach((g) => g.classList.remove("fall")); return; }
        slices.sort(() => Math.random() - 0.5).slice(0, Math.max(1, Math.ceil(slices.length / 2))).forEach((g, i) => { g.style.setProperty("animation-delay", i * 0.12 + "s"); g.classList.add("fall"); });
        clearTimeout(s.__regrow); s.__regrow = setTimeout(() => s.querySelectorAll(".n-hsnow.fall").forEach((g) => g.classList.add("regrow")), 9000);
        setTimeout(() => s.querySelectorAll(".n-hsnow.regrow").forEach((g) => g.classList.remove("fall", "regrow")), 11000);
        if (matchMedia("(prefers-reduced-motion: reduce)").matches && XK.note) XK.note(root, "A little snow slid off the heading");
      });
    }
  };
})();
