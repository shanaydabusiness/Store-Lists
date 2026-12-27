// Extras (Settings > Extras, EXTRAS.md): optional tools, on for everyone until a person switches one off for
// themselves. Their data goes only to people who have them on.
import { query } from "./db.js";
import * as packages from "./packages.js";
import * as tags from "./tags.js";
import * as returns from "./returns.js";

const OFF = { packages: false, tags: false, returns: false }; // nobody picked on this device yet: nothing to show them
const ON = { packages: true, tags: true, returns: true };
export async function on(person) {
  if (!person) return OFF;
  const { rows: [r] } = await query("select packages, tags, returns from extras where person = $1", [person]);
  return r ? { packages: r.packages, tags: r.tags, returns: r.returns } : ON;
}

// For /api/state: which are on, and the data of those only.
export async function see(person) {
  const has = await on(person);
  const [p, t, r] = await Promise.all([has.packages ? packages.list(person) : null, has.tags ? tags.list(person) : null, has.returns ? returns.list() : null]);
  return { ...has, ...(p || {}), ...(t || {}), ...(r || {}) };
}

export function routes(app, h) {
  const { bad, allow, actorName } = h;
  // Who's asking. Not signed in (only while sign-in isn't required), it's the name picked on the device.
  const who = async (req) => { allow(req, "extras.use"); return (await actorName(req)) || bad("Pick who's using this device first (tap the logo)."); };
  app.put("/api/extras", async (req, res) => {
    const me = await who(req), now = { ...(await on(me)) };
    for (const k of Object.keys(OFF)) if (typeof req.body?.[k] === "boolean") now[k] = req.body[k];
    await query(`insert into extras (person, packages, tags, returns) values ($1, $2, $3, $4)
      on conflict (person) do update set packages = excluded.packages, tags = excluded.tags, returns = excluded.returns`, [me, now.packages, now.tags, now.returns]);
    res.json(now);
  });
  packages.routes(app, { ...h, who });
  tags.routes(app, { ...h, who });
  returns.routes(app, { ...h, who });
}
