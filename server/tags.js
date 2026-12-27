// Tags on orders, like Contacted or In limbo (an extra: server/extras.js). Everyone with Tags on sees the same tags on
// an order, but each person has their own list to pick from. Tagging isn't an Update and notifies nobody.
import { query } from "./db.js";

const COLORS = ["#5ac8fa", "#ff9f7a", "#ffd60a", "#66d4cf", "#da8fff", "#ac8e68", "#ff6961", "#a3c76d"];
const MAX = 30, MAX_ALL = 300; // on one person's list; made by everyone together
// Is it on this person's list ($1)?
const LISTS = "left join tag_lists l on l.tag_id = t.id and l.person = $1", MINE = "coalesce(l.has, t.builtin or t.person is null)";
const put = (person, tag, has) => query("insert into tag_lists (person, tag_id, has) values ($1, $2, $3) on conflict (person, tag_id) do update set has = excluded.has", [person, tag, has]);

export async function list(person) {
  const [tags, on] = await Promise.all([
    query(`select t.id, t.name, t.color, t.person, ${MINE} as mine from tags t ${LISTS} order by t.id`, [person]),
    query(`select t.order_id, t.tag_id, t.created_at from order_tags t join orders o on o.id = t.order_id
           where o.deleted_at is null order by t.order_id, t.created_at, t.tag_id`),
  ]);
  return {
    tagList: tags.rows.map((t) => ({ id: t.id, name: t.name, color: t.color, mine: t.mine, by: t.person || undefined })),
    tagged: on.rows.map((t) => ({ order: t.order_id, tag: t.tag_id, at: +new Date(t.created_at) })),
  };
}

export function routes(app, { HttpError, id, text, bad, who }) {
  const room = async (me) => {
    const { rows: [{ n }] } = await query(`select count(*)::int as n from tags t ${LISTS} where ${MINE}`, [me]);
    if (n >= MAX) bad(`That's the most tags you can have (${MAX}). Remove one first.`);
  };
  // Onto your own list. If someone already made one with that name, it's that one.
  app.post("/api/tags", async (req, res) => {
    const me = await who(req), name = text(req.body?.name, "Tag", 24);
    const { rows: [old] } = await query(`select t.id, ${MINE} as mine from tags t ${LISTS} where lower(t.name) = lower($2)`, [me, name]);
    if (old?.mine) throw new HttpError(409, "That's already on your list.");
    await room(me);
    if (old) { await put(me, old.id, true); return res.status(201).json({ id: old.id }); }
    const { rows: [{ n }] } = await query("select count(*)::int as n from tags");
    if (n >= MAX_ALL) bad("There are too many tags. Remove some first.");
    const { rows: [t] } = await query(`insert into tags (name, color, person) values ($1, $2, $3) on conflict (lower(name)) do update set name = tags.name returning id`,
      [name, COLORS[n % COLORS.length], me]);
    await put(me, t.id, true);
    res.status(201).json({ id: t.id });
  });
  app.put("/api/tags/:id", async (req, res) => {
    const me = await who(req), tag = id(req.params.id);
    const { rows: [t] } = await query(`select ${MINE} as mine from tags t ${LISTS} where t.id = $2`, [me, tag]);
    if (!t) throw new HttpError(404, "That tag is gone.");
    if (!t.mine) { await room(me); await put(me, tag, true); }
    res.json({ ok: true });
  });
  // Off your own list only; orders keep it. One somebody made that's now on nobody's list and no order goes for good.
  app.delete("/api/tags/:id", async (req, res) => {
    const me = await who(req), tag = id(req.params.id);
    await query("insert into tag_lists (person, tag_id, has) select $1, id, false from tags where id = $2 on conflict (person, tag_id) do update set has = false", [me, tag]);
    await query(`delete from tags t where id = $1 and not builtin and person is not null
      and not exists (select 1 from tag_lists l where l.tag_id = t.id and l.has) and not exists (select 1 from order_tags o where o.tag_id = t.id)`, [tag]);
    res.json({ ok: true });
  });
  app.put("/api/orders/:id/tags/:tag", async (req, res) => {
    const me = await who(req), order = id(req.params.id), tag = id(req.params.tag);
    const { rows: [ok] } = await query("select 1 from orders o, tags t where o.id = $1 and o.deleted_at is null and t.id = $2", [order, tag]);
    if (!ok) throw new HttpError(404, "That order or tag is gone.");
    await query("insert into order_tags (order_id, tag_id, person) values ($1, $2, $3) on conflict do nothing", [order, tag, me]);
    res.json({ ok: true });
  });
  app.delete("/api/orders/:id/tags/:tag", async (req, res) => {
    await who(req);
    await query("delete from order_tags where order_id = $1 and tag_id = $2", [id(req.params.id), id(req.params.tag)]);
    res.json({ ok: true });
  });
}
