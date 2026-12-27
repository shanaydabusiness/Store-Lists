// Who may do what. Every rule is checked here, on the server; the app only hides what someone can't use.
//
// Roles: owner (one person), member (everyone else on the list, signed in on this device), guest (not signed in).
// A guest can only get this far while Require Sign-In is off (server/auth.js): then the site works as it always
// has, so a guest may do what a member may, except where something is the owner's or a member's own.
export const ACTIONS = {
  "orders.delete": "guest",         // delete (to Recently Deleted)
  "orders.restore": "guest",        // Undo, and Restore from Recently Deleted: see mayRestore for whose
  "orders.deleted.list": "guest",   // see Recently Deleted
  "devices.own": "member",          // see and sign out your own devices, make a 6-digit code
  "money.edit": "owner",            // Where's my money?: a member sees only their own, only the owner changes it (money.js)
  "fits.delete": "owner",           // delete a fit; anyone can still rename theirs or swap its pieces (fits.js)
  "extras.use": "guest",            // Packages, Tags and Return deadlines, for whoever switched them on (extras.js)
  "orders.purge": "owner",          // delete an order for good (from Recently Deleted)
  "admin": "owner",                 // Manage Store: members, invitations, devices, activity, Require Sign-In
};
const RANK = { guest: 0, member: 1, owner: 2 };

export const roleOf = (req) => (req.me ? req.me.role : "guest");

export function can(req, action) {
  if (!(action in ACTIONS)) return false; // an action nobody listed is refused
  if (req.private && !req.me) return false;
  return RANK[roleOf(req)] >= RANK[ACTIONS[action]];
}

// Restoring a deleted order: the owner, any; a member, the ones they deleted; someone not signed in, the ones
// deleted by someone not signed in (only possible while sign-in isn't required).
export function mayRestore(req, deletedById) {
  if (!can(req, "orders.restore")) return false;
  if (req.me?.role === "owner") return true;
  if (req.me) return deletedById === req.me.personId;
  return deletedById == null;
}
