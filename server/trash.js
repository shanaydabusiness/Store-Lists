// Deleted orders. Deleting an order hides it everywhere at once (lists, totals, profiles, store stats, Wrapped,
// Updates, follow-up reminders, stuck-order notifications) but keeps it, with its steps, ratings, follow-up and
// updates exactly as they were, for KEEP_DAYS. Restoring it brings all of that back. After KEEP_DAYS the daily
// cleanup removes it for good (its steps, follow-up and updates go with it, by the database's cascades).
//
// Only the owner can remove one early (Manage Store › Recently Deleted › Delete now: server/access-routes.js).
import { query } from "./db.js";

export const KEEP_DAYS = 30;
const cutoff = (now) => new Date(+now - KEEP_DAYS * 864e5);

// { deleted: true } the first time, { already: true } if it was deleted before, null if there's no such order.
// Deleting twice (two phones, a double tap, a stale page) changes nothing the second time.
// byId: the signed-in person who deleted it (null when not signed in), which decides who may restore it (access.js).
export async function remove(id, who, now = new Date(), byId = null) {
  const { rows } = await query("update orders set deleted_at = $2, deleted_by = $3, deleted_by_id = $4 where id = $1 and deleted_at is null returning id",
    [id, now, who, byId]);
  if (rows.length) return { deleted: true };
  const { rows: [o] } = await query("select deleted_at from orders where id = $1", [id]);
  return o ? { already: true } : null;
}

// { restored: true }, { already: true } (it isn't deleted: restored twice, or never deleted), or null when it's gone
// for good. Nothing is sent to anyone: restoring isn't news.
// An order past KEEP_DAYS counts as gone even if the daily cleanup hasn't removed it yet.
export async function restore(id, now = new Date()) {
  const { rows } = await query(`update orders set deleted_at = null, deleted_by = null, deleted_by_id = null
    where id = $1 and deleted_at is not null and deleted_at > $2 returning id, store`, [id, cutoff(now)]);
  if (rows.length) return { restored: true, store: rows[0].store };
  const { rows: [o] } = await query("select deleted_at from orders where id = $1", [id]);
  return o && o.deleted_at == null ? { already: true } : null;
}

// How many orders are in Recently Deleted.
export async function count(now = new Date()) {
  const { rows: [r] } = await query("select count(*)::int as n from orders where deleted_at is not null and deleted_at > $1", [cutoff(now)]);
  return r.n;
}

// Is this order deleted? (null: no such order)
export async function isDeleted(id) {
  const { rows: [o] } = await query("select deleted_at from orders where id = $1", [id]);
  return o ? o.deleted_at != null : null;
}

// Recently Deleted, newest first.
export async function list(now = new Date()) {
  const { rows } = await query(`
    select o.id, o.store, o.amount_cents, o.ordered_on, o.status, o.person, o.rating, o.deleted_at, o.deleted_by, o.deleted_by_id,
           (select count(*)::int from order_events e where e.order_id = o.id) as steps,
           exists (select 1 from follow_ups f where f.order_id = o.id) as follow_up
    from orders o where o.deleted_at is not null and o.deleted_at > $1
    order by o.deleted_at desc, o.id desc`, [cutoff(now)]);
  return rows.map((o) => ({
    id: o.id, store: o.store, amount: o.amount_cents / 100, date: o.ordered_on, status: o.status, by: o.person,
    rating: o.rating || undefined, steps: o.steps, followUp: o.follow_up,
    deletedAt: new Date(o.deleted_at).getTime(), deletedBy: o.deleted_by || undefined, deletedById: o.deleted_by_id ?? null,
    until: new Date(o.deleted_at).getTime() + KEEP_DAYS * 864e5,
  }));
}

// Remove orders deleted more than KEEP_DAYS ago, for good. Returns how many.
export async function purge(now = new Date()) {
  const { rowCount } = await query("delete from orders where deleted_at is not null and deleted_at <= $1", [cutoff(now)]);
  return rowCount;
}
