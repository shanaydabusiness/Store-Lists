// Extras (Settings > Extras, EXTRAS.md): optional tools each person switches on for themselves. Off for everyone to
// begin with. Their data goes only to people who have them on, so nobody else's pages change or grow.
import { query } from "./db.js";
import * as packages from "./packages.js";
import * as tags from "./tags.js";

const OFF = { packages: false, tags: false };
export async function on(person) {
  if (!person) return OFF;
  const { rows: [r] } = await query("select packages, tags from extras where person = $1", [person]);
  return r ? { packages: r.packages, tags: r.tags } : OFF;
}

// For /api/state: which are on, and the data of those only.
export async function see(person) {
  const has = await on(person);
  const [p, t] = await Promise.all([has.packages ? packages.list(person) : null, has.tags ? tags.list() : null]);
  return { ...has, ...(p || {}), ...(t || {}) };
}

export function routes(app, h) {
  const { bad, allow, actorName } = h;
  // Who's asking. Not signed in (only while sign-in isn't required), it's the name picked on the device.
  const who = async (req) => { allow(req, "extras.use"); return (await actorName(req)) || bad("Pick who's using this device first (tap the logo)."); };
  app.put("/api/extras", async (req, res) => {
    const me = await who(req), now = { ...(await on(me)) };
    for (const k of Object.keys(OFF)) if (typeof req.body?.[k] === "boolean") now[k] = req.body[k];
    await query(`insert into extras (person, packages, tags) values ($1, $2, $3)
      on conflict (person) do update set packages = excluded.packages, tags = excluded.tags`, [me, now.packages, now.tags]);
    res.json(now);
  });
  packages.routes(app, { ...h, who });
  tags.routes(app, { ...h, who });
}
