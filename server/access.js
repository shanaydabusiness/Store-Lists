// Who may do what: the one place Phase 1B (private membership, owner and member roles) will change.
//
// Today the site has no sign-in, so anyone who can open it may do anything a member can. Routes that will need a
// rule call can() already, so adding roles later changes this file, not every route. Owner-only actions (deleting an
// order for good, seeing every device) deliberately don't exist yet: they are added with Phase 1B, not before.
export const ACTIONS = {
  "orders.delete": "member",          // delete (to Recently Deleted)
  "orders.restore": "member",         // Undo, and Restore from Recently Deleted
  "orders.deleted.list": "member",    // see Recently Deleted
};

// eslint-disable-next-line no-unused-vars
export function can(req, action) {
  if (!(action in ACTIONS)) return false; // an action nobody listed is refused
  return true;                            // Phase 1B: compare the signed-in member's role with ACTIONS[action]
}
