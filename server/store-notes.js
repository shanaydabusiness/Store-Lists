// Notes about a store itself, like "Runs small": everyone sees them, anyone can add one, and only its writer can change
// or delete it. Kept by the store's name (like budgets), so a store that's only in past orders can have them too.
// They aren't an Update and notify nobody.
import { query } from "./db.js";

const MAX = 30; // on one store

// Whose note is it? One written while signed in belongs to that person signed in; someone not signed in (only possible
// while sign-in isn't required) can change the ones written that way under the name picked on their device.
const isMine = (n, me, name) => (me ? n.person === me.name : n.person_id == null && !!name && n.person === name);

// Newest first. mine: this device may change it.
export async function list(me, name) {
  const { rows } = await query("select id, store_key, person, person_id, note, created_at from store_notes order by created_at desc, id desc");
  return rows.map((n) => ({ id: n.id, store: n.store_key, by: n.person, note: n.note, at: +new Date(n.created_at), mine: isMine(n, me, name) || undefined }));
}

export function routes(app, { HttpError, bad, id, text, noteText, actorName }) {
  const noteOf = (req) => noteText(req.body?.note) || bad("Type a note first.");
  const own = async (req) => {
    const { rows: [n] } = await query("select id, person, person_id from store_notes where id = $1", [id(req.params.id)]);
    if (n && !isMine(n, req.me, await actorName(req))) throw new HttpError(403, `Only ${n.person} can change this note.`);
    return n;
  };
  app.post("/api/store-notes", async (req, res) => {
    const store = text(req.body?.store, "Store").toLowerCase(), note = noteOf(req);
    const who = await actorName(req) || bad("Pick who's using this device first: tap the logo.");
    const { rows: [{ n }] } = await query("select count(*)::int as n from store_notes where store_key = $1", [store]);
    if (n >= MAX) bad(`That's the most notes a store can have (${MAX}).`);
    const { rows: [r] } = await query("insert into store_notes (store_key, person, person_id, note) values ($1, $2, $3, $4) returning id",
      [store, who, req.me?.personId ?? null, note]);
    res.status(201).json({ id: r.id });
  });
  app.patch("/api/store-notes/:id", async (req, res) => {
    const note = noteOf(req), n = await own(req);
    if (!n) throw new HttpError(404, "That note was deleted.");
    await query("update store_notes set note = $1 where id = $2", [note, n.id]);
    res.json({ ok: true });
  });
  app.delete("/api/store-notes/:id", async (req, res) => {
    const n = await own(req);
    if (n) await query("delete from store_notes where id = $1", [n.id]); // already gone is fine
    res.json({ ok: true });
  });
}
