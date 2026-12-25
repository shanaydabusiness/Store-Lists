// "Where's my money?": who owes the owner, what they've paid, and what's cleared. At the top of Up Next (part of
// /api/state). The owner sees everyone and is the only one who can change it (access.js: "money.edit"). A member gets
// only their own; anyone else, or not signed in, gets nothing at all (see()).
//
// A loan is one person's running balance: amounts owed and payments, each with its date. At $0 it's cleared and closed;
// anything they owe after that starts a new one, so a person has at most one open loan. Money is in cents.
import { query, tx } from "./db.js";

// { to: who's owed, loans: [{ id, person, cleared, entries: [{ id, kind, amount, note, on }] }] }, oldest first
export async function all() {
  const [owner, loans, entries] = await Promise.all([
    query("select name from people where role = 'owner'"),
    query("select id, person, cleared from loans order by id"),
    query("select id, loan_id, kind, cents, note, on_date from loan_entries order by on_date, id"),
  ]);
  const of = new Map(loans.rows.map((l) => [l.id, { id: l.id, person: l.person, cleared: l.cleared, entries: [] }]));
  for (const e of entries.rows) of.get(e.loan_id)?.entries.push({ id: e.id, kind: e.kind, amount: e.cents / 100, note: e.note, on: e.on_date });
  return { to: owner.rows[0]?.name || "", loans: [...of.values()] };
}

// What this request may see of it. Decided here, so nobody's device is ever sent someone else's balance.
export async function see(me) {
  if (!me) return null;
  const m = await all();
  if (me.role === "owner") return m;
  const loans = m.loans.filter((l) => l.person.toLowerCase() === me.name.toLowerCase());
  return loans.length ? { to: m.to, loans } : null;
}

export function routes(app, { HttpError, bad, allow, id, text, cents, date }) {
  const usd = (c) => "$" + (c / 100).toLocaleString("en-US", c % 100 ? { minimumFractionDigits: 2 } : {});
  const today = () => new Date().toISOString().slice(0, 10);
  const on = (v) => date(v, "Date", { optional: true }) || today();

  // Changes to one loan happen one at a time (two quick taps can't both pay the same balance)
  async function lock(q, loanId) {
    const { rows: [l] } = await q("select id, person, cleared from loans where id = $1 for update", [loanId]);
    if (!l) throw new HttpError(404, "That's already gone.");
    return l;
  }
  // Works out the balance again and opens or closes the loan to match. Returns what's left, in cents.
  async function settle(q, loan) {
    const { rows: [s] } = await q(`select coalesce(sum(cents) filter (where kind = 'owed'), 0)::int as owed,
      coalesce(sum(cents) filter (where kind = 'paid'), 0)::int as paid from loan_entries where loan_id = $1`, [loan.id]);
    const left = s.owed - s.paid;
    if (left < 0) bad(`${loan.person} has already paid more than that would leave. Remove a payment first.`);
    if (!s.owed) { await q("delete from loans where id = $1", [loan.id]); return 0; }
    if (left && loan.cleared) {
      const { rows } = await q("select 1 from loans where lower(person) = lower($1) and not cleared", [loan.person]);
      if (rows.length) throw new HttpError(409, `${loan.person} owes something newer now, so this cleared one can't be reopened.`);
    }
    if (loan.cleared !== !left) await q("update loans set cleared = $1 where id = $2", [!left, loan.id]);
    return left;
  }

  // { person, date, amounts: [{ amount, note }] }: added to what they already owe, or a new loan
  app.post("/api/money", async (req, res) => {
    allow(req, "money.edit");
    let person = text(req.body?.person, "Name", 24);
    const { rows: [known] } = await query("select name, role from people where lower(name) = lower($1)", [person]);
    if (known?.role === "owner") bad("You can't owe yourself.");
    person = known?.name || person;
    const list = Array.isArray(req.body.amounts) ? req.body.amounts : [];
    if (!list.length || list.length > 25) bad("Add between 1 and 25 amounts at a time.");
    const day = on(req.body.date);
    const rows = list.map((a) => ({ cents: cents(a?.amount, "Amount"), note: text(a?.note, "Note", 60, { optional: true }) }));
    const loanId = await tx(async (q) => {
      // the unique index (one open loan per person) decides if two arrive at once
      await q("insert into loans (person) values ($1) on conflict (lower(person)) where not cleared do nothing", [person]);
      const { rows: [l] } = await q("select id from loans where lower(person) = lower($1) and not cleared for update", [person]);
      for (const r of rows) await q("insert into loan_entries (loan_id, kind, cents, note, on_date) values ($1, 'owed', $2, $3, $4)", [l.id, r.cents, r.note, day]);
      return l.id;
    });
    res.status(201).json({ id: loanId });
  });

  app.post("/api/money/:id/payments", async (req, res) => {
    allow(req, "money.edit");
    const loanId = id(req.params.id), amount = cents(req.body?.amount, "Payment");
    const note = text(req.body.note, "Note", 60, { optional: true }), day = on(req.body.date);
    const out = await tx(async (q) => {
      const loan = await lock(q, loanId);
      const { rows: [s] } = await q("select coalesce(sum(case kind when 'owed' then cents else -cents end), 0)::int as left from loan_entries where loan_id = $1", [loanId]);
      if (!s.left) bad(`${loan.person} is already paid up.`);
      if (amount > s.left) bad(`That's more than the ${usd(s.left)} ${loan.person} has left.`);
      const { rows: [e] } = await q("insert into loan_entries (loan_id, kind, cents, note, on_date) values ($1, 'paid', $2, $3, $4) returning id", [loanId, amount, note, day]);
      return { id: e.id, left: await settle(q, loan) / 100 };
    });
    res.status(201).json(out);
  });

  // Remove one amount or payment (Undo, or a typo)
  app.delete("/api/money/entries/:id", async (req, res) => {
    allow(req, "money.edit");
    const entryId = id(req.params.id);
    await tx(async (q) => {
      const { rows: [e] } = await q("select loan_id from loan_entries where id = $1", [entryId]);
      if (!e) return; // already removed
      const loan = await lock(q, e.loan_id);
      await q("delete from loan_entries where id = $1", [entryId]);
      await settle(q, loan);
    });
    res.json({ ok: true });
  });

  app.delete("/api/money/:id", async (req, res) => {
    allow(req, "money.edit");
    await query("delete from loans where id = $1", [id(req.params.id)]);
    res.json({ ok: true });
  });
}
