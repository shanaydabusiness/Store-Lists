// Tags on orders, like Contacted or In limbo (an extra: server/extras.js). Everyone with Tags on sees the same tags on
// an order. Tagging isn't an Update and notifies nobody.
import { query } from "./db.js";

const COLORS = ["#5ac8fa", "#ff9f7a", "#ffd60a", "#66d4cf", "#da8fff", "#ac8e68", "#ff6961", "#a3c76d"];
const MAX = 30;

export async function list() {
  const [tags, on] = await Promise.all([
    query("select id, name, color, builtin from tags order by id"),
    query(`select t.order_id, t.tag_id, t.created_at from order_tags t join orders o on o.id = t.order_id
           where o.deleted_at is null order by t.order_id, t.created_at, t.tag_id`),
  ]);
  return {
    tagList: tags.rows.map((t) => ({ id: t.id, name: t.name, color: t.color, own: !t.builtin || undefined })),
    tagged: on.rows.map((t) => ({ order: t.order_id, tag: t.tag_id, at: +new Date(t.created_at) })),
  };
}

export function routes(app, { HttpError, id, text, bad, who }) {
  app.post("/api/tags", async (req, res) => {
    await who(req);
    const name = text(req.body?.name, "Tag", 24);
    const { rows: [{ n }] } = await query("select count(*)::int as n from tags");
    if (n >= MAX) bad(`That's the most tags you can have (${MAX}). Remove one first.`);
    const { rows: [t] } = await query(`insert into tags (name, color) values ($1, $2) on conflict (lower(name)) do nothing returning id`,
      [name, COLORS[n % COLORS.length]]);
    if (!t) throw new HttpError(409, "There's already a tag with that name.");
    res.status(201).json({ id: t.id });
  });
  // Only ones people made; the five it comes with stay. It comes off every order.
  app.delete("/api/tags/:id", async (req, res) => {
    await who(req);
    await query("delete from tags where id = $1 and not builtin", [id(req.params.id)]);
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
