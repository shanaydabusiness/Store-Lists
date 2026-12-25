# Fits

Up Next has two tabs, **Lists** and **Fits**. A fit is an outfit photo plus where to buy each piece. Everyone sees every fit.

## How it works

1. **New fit** takes a screenshot (or tries the picture behind a post link). Claude lists the pieces; people can leave some
   out or add one it missed.
2. Each piece is searched for everywhere and at the clothing stores on the store list, then Claude scores the results
   against the photo.
   Kids' sizes, the wrong gender, foreign sites, used and sold-out items are dropped.
3. A piece shows one main pick, two alternatives and "+n more" for the rest. The main
   pick is the closest match from any store; a near-tie goes to a store on the list, then the brand's own site, and
   resellers come last. The alternatives are the best match from our stores and the cheapest good one.
4. **Add to Up Next** puts each pick under its store in the person's list, with Undo.

Only the store owner can delete a fit. Anyone can rename one, swap its picks or leave a piece out.

Labels: **Exact** (the brand is visible in the photo and matches), **Close**, **Similar**. About the store: **Done before** (anyone in the squad
has an order there that was delivered or kept, with their pictures) or **In our stores** (on the list, nobody yet).
A pick someone swaps to stays when the piece is looked up again; otherwise the new best match takes over.
Prices are from the day they were looked up, and the page says which. Results over 30 days old are looked up again when the fit is opened.

## Settings (Railway variables)

| Variable | |
|---|---|
| `ANTHROPIC_API_KEY` | reads photos and checks matches. The default model needs an account with 30-day data retention |
| `FIRECRAWL_API_KEY` | product search (Channel3, through Firecrawl) |
| `FITS_PER_PERSON` | lookups per person in 24 hours, default 10 |
| `FITS_PER_DAY` | lookups for everyone in 24 hours, default 40 |
| `FITS_MODEL` | a different Claude model |

Without both keys, saved fits still work and New fit is hidden. Photos are sent to Anthropic; only search words go to Firecrawl.

## Starter fits

`server/starter-fits/<key>.json` with `<key>.jpg` beside it. Each is added once, at startup; one without its photo is
skipped, and one that's been deleted doesn't come back. Only the owner can edit them.
Raise `version` in the file to refresh one that's already on the site.

Code: `server/fits.js` (saving, limits), `server/fit-finder.js` (reading and searching), `public/fits.js`, `public/fits.css`.
Tests: `test/fits.test.mjs`, with made-up answers in place of the paid services.
