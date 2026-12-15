"""Railway cost model for Store Lists, existing app vs the Christmas update.

    python3 mockups/christmas-v4/bench/costs.py [cpu_ms_per_state_request]

Prices: Railway's published rates (docs.railway.com/pricing/plans, checked 15 Dec 2026):
RAM $10/GB-month, CPU $20/vCPU-month, egress $0.05/GB, volumes $0.15/GB-month. Hobby is $5/month and includes $5 of usage.

Measured inputs (local copy, see results.json): /api/state is 20.5 KB raw (3.7 KB gzipped) with today's 48 orders;
the theme is 449 KB raw / 118 KB gzipped, of which the village explorer is ~139 KB raw / 37 KB gzipped.
Actual Railway usage the owner shared (period length not yet confirmed): memory 2981.40 GB-min ($0.6901),
CPU 11.51 vCPU-min ($0.0053), egress 0.18 GB ($0.0089), volume 3708.89 GB-min ($0.0129), VM lines $0.0008; total $0.7181.
"""
import sys

MIN_PER_MONTH = 30 * 24 * 60
RAM, CPU, EGRESS, VOL = 10.0, 20.0, 0.05, 0.15  # $ per GB-month, vCPU-month, GB, GB-month
cpu_ms = float(sys.argv[1]) if len(sys.argv) > 1 else 5.0

print("== What the shared Railway numbers imply ==")
total = 0.7181
for days in (7, 10, 14, 21, 30):
    mins = days * 1440
    print(f"  if {days:>2} days have elapsed: average memory {2981.40 / mins * 1024:5.0f} MB, volume {3708.89 / mins:4.2f} GB, "
          f"so a full month costs about ${total * 30 / days:4.2f} in usage")

STATE_KB_PER_5_USERS = 20.5          # grows with the order history; assume history grows with the number of people
THEME_MB_RAW, THEME_MB_GZ = 449 / 1024, 118 / 1024
# usage profiles per person per day: minutes with the app open and visible, and full downloads of the theme
# (a download happens after a deploy or when the browser drops its cache; "heavy" assumes that happens often)
PROFILES = {"light": (10, 0.3), "ordinary": (30, 1), "heavy": (90, 3)}

print("\n== Monthly usage cost by people and habit (USD) ==")
print("  existing: polling egress + polling CPU, on top of the fixed memory (~$1.5-2.7/month, see above)")
print("  christmas: extra egress for the theme files; no extra server memory or background work")
print(f"  {'people':>6} {'habit':>9} | {'poll egress':>11} {'poll CPU':>8} | {'xmas now':>8} {'xmas gz+cache':>13}")
for n in (5, 10, 25, 50):
    for name, (mins, dl) in PROFILES.items():
        state_kb = STATE_KB_PER_5_USERS * max(1, n / 5)
        fetches = n * mins * 3 * 30                  # one /api/state every 20 s while visible
        poll_gb = fetches * state_kb / 1024 / 1024
        poll_cpu = fetches * cpu_ms / 1000 / 60 / MIN_PER_MONTH * CPU  # vCPU-min -> $
        xmas_now = n * dl * 30 * THEME_MB_RAW / 1024 * EGRESS        # uncompressed, as the server sends files today
        xmas_best = n * 2 * THEME_MB_GZ / 1024 * EGRESS              # gzip + versioned immutable caching: ~2 deploys a month
        print(f"  {n:>6} {name:>9} | ${poll_gb * EGRESS:>9.3f} ${poll_cpu:>7.3f} | ${xmas_now:>7.3f} ${xmas_best:>12.4f}")
