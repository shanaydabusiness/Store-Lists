// Tracking numbers, loaded by the web app (as a plain script) and by the server (imported): which carrier a number
// looks like, and where to see it on the carrier's own site. A guess from the number's shape; live tracking corrects it.
(function () {
  const SHAPES = [
    ["UPS", /^1Z[0-9A-Z]{16}$/],
    ["USPS", /^(420\d{5}(\d{4})?)?9[1-5]\d{18,20}$/],
    ["USPS", /^[A-Z]{2}\d{9}US$/],
    ["Amazon", /^TBA\d{10,13}$/],
    ["OnTrac", /^(1LS[0-9A-Z]{12,15}|C\d{14}|D\d{14})$/],
    ["DHL", /^(JD\d{16,18}|JJD\d{16,18}|GM\d{16,20}|\d{10})$/],
    ["FedEx", /^(\d{12}|\d{15}|96\d{18,20}|61\d{18})$/],
  ];
  const LINKS = {
    UPS: "https://www.ups.com/track?tracknum=",
    USPS: "https://tools.usps.com/go/TrackConfirmAction?tLabels=",
    FedEx: "https://www.fedex.com/fedextrack/?trknbr=",
    DHL: "https://www.dhl.com/us-en/home/tracking.html?tracking-id=",
  };
  const clean = v => String(v ?? "").toUpperCase().replace(/[\s.]/g, "");
  const carrier = n => (SHAPES.find(([, re]) => re.test(n)) || [""])[0];
  const valid = n => /^[A-Z0-9_-]{8,40}$/.test(n) && /\d/.test(n);
  // The number in whatever was pasted: just the number (spaces are fine), a tracking link, or a line from an email.
  function find(v) {
    const whole = clean(v);
    if (valid(whole)) return whole;
    const parts = String(v ?? "").toUpperCase().split(/[^A-Z0-9_-]+/).filter(valid);
    return parts.find(carrier) || (/https?:/i.test(v) ? "" : parts.find(p => /\d{6}/.test(p))) || "";
  }
  const link = (name, n) => (LINKS[name] || "https://www.ship24.com/tracking?p=") + encodeURIComponent(n);
  globalThis.Carriers = { find, valid, carrier, link, onSite: name => (name in LINKS ? name : "") };
})();
