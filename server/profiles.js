// Profiles 2.0 (Squad Phase 2): each person's display name, pronouns, bio, theme, accent, frame, picture and banner.
// How it works and why: PROFILES.md. What may be picked: public/cosmetics.js. Image checks: server/images.js.
//
// - Only a signed-in person edits a profile, and only their own: whose it is comes from the device's sign-in
//   (req.me), never from the request. That holds even while Require sign-in is off.
// - A paused person keeps their profile but can't change it (a paused device isn't signed in).
// - The owner can remove what someone set (Manage Store's Activity keeps a record). Ordinary edits make no Updates
//   and send no notifications.
// - Images: a new picture or banner is stored, then the profile points at it, then the old one is deleted, all in
//   one transaction. If anything fails, nothing changes and the old image stays.
import { query, tx, toBuffer } from "./db.js";
import * as auth from "./auth.js";
import { can } from "./access.js";
import { accept, ImageError } from "./images.js";
import "../public/cosmetics.js";

const C = globalThis.Cosmetics;
export const FIELDS = ["picture", "banner", "display", "pronouns", "bio"]; // what the owner can remove one by one
const photoUrl = (id) => (id ? `/api/profile-photos/${id}` : null);

export const toJson = (r) => ({
  person: r.name, display: r.display_name || null, pronouns: r.pronouns || null, bio: r.bio || null,
  theme: r.theme || null, accent: r.accent || null, frame: r.frame || null,
  picture: photoUrl(r.picture_id), banner: photoUrl(r.banner_id), v: r.version,
});
// Everyone's, for /api/state (only people who changed something have a row)
export async function all(q = query) {
  const { rows } = await q(`select p.name, f.* from profiles f join people p on p.id = f.person_id order by p.position, p.name`);
  return rows.map(toJson);
}
async function one(q, personId) {
  const { rows: [r] } = await q(`select p.name, f.* from profiles f join people p on p.id = f.person_id where f.person_id = $1`, [personId]);
  return r || null;
}

export function routes(app, { HttpError, bad, id }) {
  // Whose profile: the signed-in person on this device. A paused person's devices aren't signed in.
  const editor = (req) => {
    if (req.me) return req.me;
    if (req.auth === "suspended") throw new HttpError(403, "Your account is paused, so your profile can't be changed right now.");
    throw new HttpError(401, "Sign in on this device to edit your profile.");
  };

  app.put("/api/profile", async (req, res) => {
    const me = editor(req), b = req.body || {};
    if (auth.tooMany("profile:" + me.personId, 60, 3600e3)) throw new HttpError(429, "That's a lot of changes in an hour. Try again a little later.");
    auth.hit("profile:" + me.personId);

    // Anything left out of the request stays as it is; null or "" clears it.
    // The text: one line each, trimmed, within the limits
    const txt = (f, max) => (b[f] === undefined ? undefined : C.clean(b[f], max) || null);
    const display = txt("display", C.LIMITS.display), pronouns = txt("pronouns", C.LIMITS.pronouns), bio = txt("bio", C.LIMITS.bio);
    const key = display ? C.nameKey(display) : display; // undefined: unchanged
    if (display && !key) bad("Use some letters or numbers in your display name.");
    // The look: only items from the catalog that this person may use
    const pick = (v, find, what) => {
      if (v === undefined) return undefined;
      if (v === null || v === "") return null;
      const it = find(v); if (!it || !C.mayUse(it, me)) bad(`That ${what} isn't available.`); return it.id;
    };
    const theme = pick(b.theme, C.theme, "theme"), accent = pick(b.accent, C.accent, "colour"), frame = pick(b.frame, C.frame, "frame");
    // Images: "keep" (or left out), null to remove, or a new one as a data: URL
    const img = {};
    for (const slot of ["picture", "banner"]) {
      const v = b[slot];
      if (v === undefined || v === "keep") img[slot] = { keep: true };
      else if (v === null || v === "remove") img[slot] = { remove: true };
      else { try { img[slot] = accept(slot, v); } catch (e) { if (e instanceof ImageError) bad(e.message); throw e; } }
    }

    const saved = await tx(async (q) => {
      const cur = await one(q, me.personId);
      const have = cur ? cur.version : 0;
      if (Number(b.version ?? -1) !== have) throw new HttpError(409, "Your profile was changed on another device.");
      const was = (v, old) => (v === undefined ? old ?? null : v);
      const f = { display: was(display, cur?.display_name), key: was(key, cur?.display_key), pronouns: was(pronouns, cur?.pronouns),
        bio: was(bio, cur?.bio), theme: was(theme, cur?.theme), accent: was(accent, cur?.accent), frame: was(frame, cur?.frame) || C.DEFAULT_FRAME };
      if (key) {
        // Nobody else's name, account or display (your own account name, in any case, is fine)
        const { rows: people } = await q("select id, name from people");
        const taken = people.find((p) => p.id !== me.personId && C.nameKey(p.name) === key);
        if (taken) bad(`That's ${taken.name}'s name. Pick something only you use.`);
        const { rows: [other] } = await q(`select p.name from profiles f join people p on p.id = f.person_id
          where f.display_key = $1 and f.person_id <> $2`, [key, me.personId]);
        if (other) bad(`${other.name} already goes by that name. Pick something only you use.`);
      }
      const add = async (slot) => {
        if (!img[slot].data) return null;
        const { rows: [r] } = await q(`insert into profile_photos (person_id, slot, mime, data, bytes) values ($1, $2, $3, $4, $5) returning id`,
          [me.personId, slot, img[slot].mime, img[slot].data, img[slot].data.length]);
        return r.id;
      };
      const next = (slot, curId) => (img[slot].keep ? curId : null);
      const pictureId = (await add("picture")) ?? next("picture", cur?.picture_id ?? null);
      const bannerId = (await add("banner")) ?? next("banner", cur?.banner_id ?? null);
      // A banner photo and a theme don't go together: the photo wins
      const themeId = bannerId ? null : f.theme;
      let wrote;
      try {
        // Only over the version this save started from: two saves at once can't both win (the second one waits for
        // the first, then finds a newer version and changes nothing).
        wrote = await q(`insert into profiles (person_id, display_name, display_key, pronouns, bio, theme, accent, frame, picture_id, banner_id, version, updated_at, updated_by)
          values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 1, now(), $1)
          on conflict (person_id) do update set display_name = $2, display_key = $3, pronouns = $4, bio = $5, theme = $6, accent = $7,
            frame = $8, picture_id = $9, banner_id = $10, version = profiles.version + 1, updated_at = now(), updated_by = $1
          where profiles.version = $11`,
          [me.personId, f.display, f.key, f.pronouns, f.bio, themeId, f.accent, f.frame, pictureId, bannerId, have]);
      } catch (e) {
        if (e.code === "23505" || /profiles_display_key|duplicate key/.test(e.message)) bad("Someone just took that name. Pick another.");
        throw e;
      }
      if (!wrote.rowCount) throw new HttpError(409, "Your profile was changed on another device.");
      // Only now, with the new ones saved and in place: the images they replace
      const gone = [cur?.picture_id !== pictureId && cur?.picture_id, cur?.banner_id !== bannerId && cur?.banner_id].filter(Boolean);
      if (gone.length) await q("delete from profile_photos where id = any($1::int[])", [gone]);
      return one(q, me.personId);
    });
    res.set("cache-control", "no-store").json({ ok: true, profile: toJson(saved) });
  });

  // The owner: remove something someone set, or put their whole profile back to the default. Needs confirm = their id.
  app.post("/api/admin/profiles/:id/reset", async (req, res) => {
    if (!can(req, "admin")) throw new HttpError(req.me ? 403 : 401, "Only the store owner can do that.");
    const me = req.me, personId = id(req.params.id);
    if (Number(req.body?.confirm) !== personId) bad("Confirm whose profile to reset.");
    if (personId === me.personId) bad("Use Edit profile for your own.");
    const fields = Array.isArray(req.body?.fields) ? req.body.fields : [];
    const everything = fields.includes("all");
    if (!everything && (!fields.length || fields.some((f) => !FIELDS.includes(f)))) bad("Pick what to reset.");
    const out = await tx(async (q) => {
      const cur = await one(q, personId);
      if (!cur) return { changed: [] };
      const changed = everything ? ["all"] : fields.filter((f) => ({ picture: cur.picture_id, banner: cur.banner_id, display: cur.display_name, pronouns: cur.pronouns, bio: cur.bio })[f]);
      if (!changed.length) return { changed };
      const gone = [];
      if (everything) {
        gone.push(cur.picture_id, cur.banner_id);
        await q("delete from profiles where person_id = $1", [personId]);
      } else {
        const set = [];
        if (changed.includes("picture")) { set.push("picture_id = null"); gone.push(cur.picture_id); }
        if (changed.includes("banner")) { set.push("banner_id = null"); gone.push(cur.banner_id); }
        if (changed.includes("display")) set.push("display_name = null", "display_key = null");
        if (changed.includes("pronouns")) set.push("pronouns = null");
        if (changed.includes("bio")) set.push("bio = null");
        await q(`update profiles set ${set.join(", ")}, version = version + 1, updated_at = now(), updated_by = $2 where person_id = $1`, [personId, me.personId]);
      }
      const ids = gone.filter(Boolean);
      if (ids.length) await q("delete from profile_photos where id = any($1::int[])", [ids]);
      const what = everything ? "everything" : changed.map((f) => ({ display: "display name" })[f] || f).join(", ");
      await auth.log(me, "profile.reset", { person: personId, detail: what }, q);
      return { changed, profile: everything ? null : await one(q, personId) };
    });
    res.set("cache-control", "no-store").json({ ok: true, changed: out.changed, profile: out.profile ? toJson(out.profile) : null });
  });

  // A picture or banner. Each image has its own id and never changes (a new one gets a new id), so it's kept a year
  // by the browser, and only by the browser ("private"). While sign-in is required, only signed-in devices get here.
  app.get("/api/profile-photos/:id", async (req, res) => {
    const { rows: [r] } = await query("select mime, data from profile_photos where id = $1", [id(req.params.id)]);
    if (!r) throw new HttpError(404, "Not found.");
    res.set({ "content-type": r.mime, "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" }).send(toBuffer(r.data));
  });
}
