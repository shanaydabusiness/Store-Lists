// Private access routes: signing in (invitations, codes, owner recovery), your own devices, and Manage Store
// (owner only). Rules: server/access.js. How it works: server/auth.js and ACCESS.md.
import { query, tx } from "./db.js";
import * as auth from "./auth.js";
import * as push from "./push.js";
import { can } from "./access.js";

// Colours for people added in Manage Store (two-colour gradients like everyone's; fg = the initial's colour).
// Ones already used by someone are left out of the choices.
export const PALETTE = [
  ["linear-gradient(135deg, #0a84ff, #40c8e0)", "#ffffff"], ["linear-gradient(135deg, #7d5cff, #bf5af2)", "#ffffff"],
  ["linear-gradient(135deg, #12a150, #2fc79a)", "#ffffff"], ["linear-gradient(135deg, #e6335a, #ff6b8b)", "#ffffff"],
  ["linear-gradient(135deg, #e8740c, #ffad33)", "#ffffff"], ["linear-gradient(135deg, #c99a06, #f2cc4f)", "#1c1c1e"],
  ["linear-gradient(135deg, #b8139f, #ee5fd0)", "#ffffff"], ["linear-gradient(135deg, #55606e, #a3adba)", "#ffffff"],
  ["linear-gradient(135deg, #4f8a10, #a6d94a)", "#1c1c1e"], ["linear-gradient(135deg, #0e7c86, #34c3c9)", "#ffffff"],
  ["linear-gradient(135deg, #8a4b22, #c98a55)", "#ffffff"], ["linear-gradient(135deg, #3a3fb8, #7a7ff0)", "#ffffff"],
];

export function routes(app, { HttpError, bad, id, text }) {
  const signedIn = (req) => { if (!req.me) throw new HttpError(401, "Sign in on this device first."); return req.me; };
  const owner = (req) => { if (!can(req, "admin")) throw new HttpError(req.me ? 403 : 401, "Only the store owner can do that."); return req.me; };
  const done = (res, out, req) => { auth.setCookie(req, res, out.raw); res.set("cache-control", "no-store").json({ ok: true, name: out.name }); };
  const wrap = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) {
      if (e instanceof auth.AuthError) return res.status(e.status).set("cache-control", "no-store").json({ error: e.message, reason: e.reason });
      throw e;
    }
  };
  // The owner can't end up with no signed-in device by accident (Manage Store would be out of reach).
  async function ownerKeepsOne(personId, ids) {
    const { rows: [p] } = await query("select role from people where id = $1", [personId]);
    if (p?.role !== "owner") return;
    const { rows: [{ n }] } = await query("select count(*)::int as n from devices where person_id = $1 and revoked_at is null and not (id = any($2::int[]))", [personId, ids]);
    if (!n) throw new HttpError(409, "That's the owner's last signed-in device. Sign in on another device first (Add a device), so you don't lose Manage Store.");
  }

  /* ---------- signing in ---------- */
  app.get("/api/auth/status", wrap(async (req, res) => {
    res.set("cache-control", "no-store").json({
      signedIn: !!req.me, state: req.auth, private: req.private, recovery: await auth.recoveryState(),
      me: req.me ? { name: req.me.name, role: req.me.role, device: req.me.label, deviceId: req.me.deviceId } : null,
    });
  }));
  app.post("/api/auth/invite", wrap(async (req, res) => {
    if (auth.tooMany("peek:" + req.ip, 30, 600e3)) throw new HttpError(429, "Too many tries. Wait a few minutes.");
    auth.hit("peek:" + req.ip);
    res.set("cache-control", "no-store").json(await auth.peekInvite(req.body?.token, req));
  }));
  app.post("/api/auth/invite/accept", wrap(async (req, res) => {
    if (auth.tooMany("join:" + req.ip, 20, 600e3)) throw new HttpError(429, "Too many tries. Wait a few minutes.");
    auth.hit("join:" + req.ip);
    done(res, await auth.acceptInvite(req.body?.token, req, req.body?.app === true), req);
  }));
  app.post("/api/auth/code/redeem", wrap(async (req, res) => done(res, await auth.redeemCode(req.body?.code, req, req.body?.app === true), req)));
  app.post("/api/auth/recover", wrap(async (req, res) => done(res, await auth.recover(req.body?.key, req, req.body?.app === true), req)));

  /* ---------- your own devices ---------- */
  app.post("/api/auth/code", wrap(async (req, res) => {
    const me = signedIn(req);
    res.set("cache-control", "no-store").json(await auth.createCode(me));
  }));
  app.get("/api/auth/devices", async (req, res) => {
    const me = signedIn(req);
    const { rows } = await query(`select id, label, via, created_at, last_seen_at from devices
      where person_id = $1 and revoked_at is null order by last_seen_at desc`, [me.personId]);
    res.set("cache-control", "no-store").json({ devices: rows.map((d) => deviceJson(d, me)) });
  });
  app.post("/api/auth/devices/:id/revoke", async (req, res) => {
    const me = signedIn(req), devId = id(req.params.id);
    const { rows: [d] } = await query("select person_id from devices where id = $1 and revoked_at is null", [devId]);
    if (!d || d.person_id !== me.personId) throw new HttpError(404, "That device isn't signed in.");
    await ownerKeepsOne(me.personId, [devId]);
    await auth.revokeDevices("id = $1", [devId]);
    await auth.log(me, "device.revoke", { person: me.personId, detail: "their own device" });
    if (devId === me.deviceId) auth.clearCookie(req, res);
    res.json({ ok: true });
  });
  // This device (sign out), or every other one of yours, or all of yours including this one
  app.post("/api/auth/signout", async (req, res) => {
    const me = signedIn(req), scope = req.body?.scope || "this";
    if (!["this", "others", "all"].includes(scope)) bad("Pick which devices.");
    const [where, params] = scope === "this" ? ["id = $1", [me.deviceId]]
      : scope === "others" ? ["person_id = $1 and id <> $2", [me.personId, me.deviceId]] : ["person_id = $1", [me.personId]];
    if (scope !== "others") {
      const { rows } = await query(`select id from devices where revoked_at is null and ${where}`, params);
      await ownerKeepsOne(me.personId, rows.map((r) => r.id));
    }
    const gone = await auth.revokeDevices(where, params);
    await auth.log(me, scope === "this" ? "signout" : "signout." + scope, { person: me.personId, detail: `${gone.length} device${gone.length === 1 ? "" : "s"}` });
    if (scope !== "others") auth.clearCookie(req, res);
    res.json({ ok: true, signedOut: gone.length });
  });

  /* ---------- Manage Store (owner) ---------- */
  app.get("/api/admin/overview", async (req, res) => {
    owner(req);
    const [people, invites, devices, subs, legacy] = await Promise.all([
      query(`select p.id, p.name, p.bg, p.fg, p.role, p.suspended_at, p.created_at,
               (select count(*)::int from orders o where o.person = p.name and o.deleted_at is null) as orders
             from people p order by p.position, p.name`),
      query(`select id, person_id, created_at, expires_at, used_at, revoked_at from invites
             where (used_at is null and revoked_at is null and expires_at > now()) or created_at > now() - interval '30 days'
             order by created_at desc limit 200`),
      query(`select id, person_id, label, via, created_at, last_seen_at from devices where revoked_at is null order by last_seen_at desc`),
      query(`select d.person_id, count(*)::int as n from push_subs s join devices d on d.id = s.device_id group by d.person_id`),
      query(`select person, count(*)::int as n from push_subs where device_id is null group by person`),
    ]);
    const subsOf = new Map(subs.rows.map((r) => [r.person_id, r.n])), legacyOf = new Map(legacy.rows.map((r) => [r.person, r.n]));
    const used = new Set(people.rows.map((p) => p.bg));
    res.set("cache-control", "no-store").json({
      me: { personId: req.me.personId, deviceId: req.me.deviceId },
      access: { private: await auth.privateOn({ fresh: true }), forcedOpen: process.env.PRIVATE_ACCESS === "off",
        recovery: (process.env.OWNER_RECOVERY_KEY || "").length >= 20 },
      members: people.rows.map((p) => ({
        id: p.id, name: p.name, bg: p.bg, fg: p.fg, role: p.role, suspended: !!p.suspended_at, orders: p.orders,
        added: p.created_at ? +new Date(p.created_at) : null,
        notifications: subsOf.get(p.id) || 0, oldNotifications: legacyOf.get(p.name) || 0,
      })),
      invites: invites.rows.map((i) => ({
        id: i.id, person: i.person_id, created: +new Date(i.created_at), expires: +new Date(i.expires_at),
        state: i.revoked_at ? "revoked" : i.used_at ? "used" : +new Date(i.expires_at) <= Date.now() ? "expired" : "pending",
        usedAt: i.used_at ? +new Date(i.used_at) : null,
      })),
      devices: devices.rows.map((d) => ({ ...deviceJson(d, req.me), person: d.person_id })),
      unlinkedNotifications: legacy.rows.reduce((a, r) => a + r.n, 0),
      palette: PALETTE.filter(([bg]) => !used.has(bg)).map(([bg, fg]) => ({ bg, fg })),
    });
  });

  app.post("/api/admin/members", async (req, res) => {
    const me = owner(req);
    const name = text(req.body.name, "Name", 20);
    if (!/^[\p{L}][\p{L}' .-]*$/u.test(name)) bad("Use letters only for the name.");
    const colour = PALETTE.find(([bg]) => bg === req.body.bg) || bad("Pick a colour.");
    const person = await tx(async (q) => {
      const { rows: dup } = await q("select name from people where lower(name) = lower($1)", [name]);
      if (dup.length) bad(`${dup[0].name} is already on the list.`);
      const { rows: [p] } = await q(`insert into people (name, bg, fg, position, created_at)
        values ($1, $2, $3, (select coalesce(max(position), -1) + 1 from people), now()) returning id`, [name, colour[0], colour[1]]);
      await auth.log(me, "member.add", { person: p.id }, q);
      return p.id;
    });
    res.status(201).json({ ok: true, id: person });
  });

  async function member(personId) {
    const { rows: [p] } = await query("select id, name, role, suspended_at from people where id = $1", [personId]);
    if (!p) throw new HttpError(404, "That person isn't on the list.");
    return p;
  }
  app.post("/api/admin/members/:id/suspend", async (req, res) => {
    const me = owner(req), p = await member(id(req.params.id));
    if (p.role === "owner") throw new HttpError(409, "The owner can't be paused.");
    await query("update people set suspended_at = now() where id = $1 and suspended_at is null", [p.id]);
    auth.forget();
    await auth.log(me, "member.suspend", { person: p.id });
    res.json({ ok: true });
  });
  app.post("/api/admin/members/:id/reactivate", async (req, res) => {
    const me = owner(req), p = await member(id(req.params.id));
    await query("update people set suspended_at = null where id = $1", [p.id]);
    auth.forget();
    await auth.log(me, "member.reactivate", { person: p.id });
    res.json({ ok: true });
  });

  // An invitation link, shown once (only its hash is kept). Make as many as needed, one per device.
  app.post("/api/admin/members/:id/invites", async (req, res) => {
    const me = owner(req);
    const origin = `${req.protocol}://${req.get("host")}`;
    let inv;
    try { inv = await auth.createInvite(id(req.params.id), me.personId, origin); }
    catch (e) { if (e instanceof auth.AuthError) throw new HttpError(e.status, e.message); throw e; }
    // A replacement: the invitations still waiting for that person are cancelled
    if (req.body?.replace) await query("update invites set revoked_at = now() where person_id = $1 and id <> $2 and used_at is null and revoked_at is null", [id(req.params.id), inv.id]);
    await auth.log(me, req.body?.replace ? "invite.replace" : "invite.create", { person: id(req.params.id) });
    res.status(201).set("cache-control", "no-store").json(inv);
  });
  app.delete("/api/admin/invites/:id", async (req, res) => {
    const me = owner(req);
    const { rows: [i] } = await query("update invites set revoked_at = now() where id = $1 and used_at is null and revoked_at is null returning person_id", [id(req.params.id)]);
    if (i) await auth.log(me, "invite.revoke", { person: i.person_id });
    res.json({ ok: true, revoked: !!i });
  });

  app.post("/api/admin/devices/:id/revoke", async (req, res) => {
    const me = owner(req), devId = id(req.params.id);
    const { rows: [d] } = await query("select person_id, label from devices where id = $1 and revoked_at is null", [devId]);
    if (!d) return res.json({ ok: true, revoked: false });
    await ownerKeepsOne(d.person_id, [devId]);
    await auth.revokeDevices("id = $1", [devId]);
    await auth.log(me, "device.revoke", { person: d.person_id, detail: d.label });
    if (devId === me.deviceId) auth.clearCookie(req, res);
    res.json({ ok: true, revoked: true });
  });
  app.post("/api/admin/members/:id/signout", async (req, res) => {
    const me = owner(req), p = await member(id(req.params.id));
    const { rows } = await query("select id from devices where person_id = $1 and revoked_at is null", [p.id]);
    await ownerKeepsOne(p.id, rows.map((r) => r.id));
    const gone = await auth.revokeDevices("person_id = $1", [p.id]);
    await auth.log(me, "device.revoke.all", { person: p.id, detail: `${gone.length} device${gone.length === 1 ? "" : "s"}` });
    res.json({ ok: true, signedOut: gone.length });
  });

  // Delete for good, from Recently Deleted only (an order that isn't deleted can't be removed this way).
  app.delete("/api/admin/orders/:id", async (req, res) => {
    const me = owner(req), orderId = id(req.params.id);
    if (Number(req.body?.confirm) !== orderId) bad("Confirm which order to delete for good.");
    const { rows: [o] } = await query("delete from orders where id = $1 and deleted_at is not null returning store, amount_cents, person", [orderId]);
    if (!o) throw new HttpError(409, "Only orders in Recently Deleted can be deleted for good.");
    push.orderDeleted(orderId);
    await auth.log(me, "order.purge", { order: orderId, detail: `${o.person}'s ${o.store} order · $${(o.amount_cents / 100).toFixed(2)}` });
    res.json({ ok: true });
  });

  app.get("/api/admin/activity", async (req, res) => {
    owner(req);
    const before = req.query.before ? id(req.query.before) : null;
    const { rows } = await query(`select a.id, a.at, a.action, a.detail, a.order_id, ap.name as actor, tp.name as person, d.label as device
      from admin_log a left join people ap on ap.id = a.actor_id left join people tp on tp.id = a.person_id
        left join devices d on d.id = a.device_id
      where ($1::int is null or a.id < $1) order by a.id desc limit 50`, [before]);
    res.set("cache-control", "no-store").json({
      days: auth.LOG_DAYS,
      entries: rows.map((r) => ({ id: r.id, at: +new Date(r.at), action: r.action, actor: r.actor || null, person: r.person || null,
        device: r.device || null, order: r.order_id || null, detail: r.detail || null })),
    });
  });

  // Require Sign-In. confirm must say which way, so it can't be flipped by a stray request.
  app.put("/api/admin/access", async (req, res) => {
    const me = owner(req);
    const on = req.body?.private === true;
    if (req.body?.confirm !== (on ? "require" : "open")) bad("Confirm the change.");
    if (on && process.env.PRIVATE_ACCESS === "off") throw new HttpError(409, "PRIVATE_ACCESS=off is set in Railway, which keeps the site open. Remove it first.");
    res.json({ ok: true, private: await auth.setPrivate(on, me) });
  });
}

const deviceJson = (d, me) => ({
  id: d.id, label: d.label, via: d.via, added: +new Date(d.created_at), seen: +new Date(d.last_seen_at), current: d.id === me?.deviceId,
});

