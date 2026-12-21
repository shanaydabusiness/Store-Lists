// Starting data, loaded into an empty database on first run.
// Orders come from the original tracker; stores and categories from the approved mockup.

export const PEOPLE = [
  {
    "name": "Abram",
    "bg": "linear-gradient(135deg, #7d5cff, #bf5af2)",
    "fg": "#ffffff"
  },
  {
    "name": "Alex",
    "bg": "linear-gradient(135deg, #12a150, #2fc79a)",
    "fg": "#ffffff"
  },
  {
    "name": "Jaxon",
    "bg": "linear-gradient(135deg, #e6335a, #ff6b8b)",
    "fg": "#ffffff"
  },
  {
    "name": "Preston",
    "role": "owner",
    "bg": "linear-gradient(135deg, #0a84ff, #40c8e0)",
    "fg": "#ffffff"
  },
  {
    "name": "Isaac",
    "bg": "linear-gradient(135deg, #e8740c, #ffad33)",
    "fg": "#ffffff"
  },
  { "name": "Caleb", "bg": "linear-gradient(135deg, #c99a06, #f2cc4f)", "fg": "#1c1c1e" },
  { "name": "Kadyn", "bg": "linear-gradient(135deg, #b8139f, #ee5fd0)", "fg": "#ffffff" },
  { "name": "Simon", "bg": "linear-gradient(135deg, #55606e, #a3adba)", "fg": "#ffffff" },
  { "name": "Logan", "bg": "linear-gradient(135deg, #4f8a10, #a6d94a)", "fg": "#1c1c1e" }
];

export const CATEGORIES = [
  {"name": "Clothing", "stores": [["Abercrombie & Fitch", "abercrombie.com"], ["Acne Studios", "acnestudios.com"], ["Banana Republic", "bananarepublic.com"], ["Buck Mason", "buckmason.com"], ["Calvin Klein", "calvinklein.us"], ["Comfrt", "comfrt.com"], ["Elwood", "elwoodclothing.com"], ["Fanatics", "fanatics.com"], ["Gap", "gap.com"], ["H&M", "hm.com"], ["Hollister", "hollisterco.com"], ["J.Crew", "jcrew.com"], ["Levi's", "levi.com"], ["Macy's", "macys.com"], ["Madewell", "madewell.com"], ["mnml", "mnml.la"], ["Ralph Lauren", "ralphlauren.com"], ["Skims", "skims.com"], ["True Classic", "trueclassictees.com"], ["Uniqlo", "uniqlo.com"], ["Urban Outfitters", "urbanoutfitters.com"], ["Vineyard Vines", "vineyardvines.com"], ["Zara", "zara.com"]]},
  {"name": "Shoes & Accessories", "stores": [["Adidas", "adidas.com"], ["Allbirds", "allbirds.com"], ["Asics", "asics.com"], ["Birkenstock", "birkenstock.com"], ["Bombas", "bombas.com"], ["Boot Barn", "bootbarn.com"], ["Brooks Running", "brooksrunning.com"], ["Coach", "coach.com"], ["New Balance", "newbalance.com"], ["Nike", "nike.com"], ["Olukai", "olukai.com"], ["Pandora", "pandora.net"], ["SNKRS", "nike.com"], ["Swarovski", "swarovski.com"], ["Timberland", "timberland.com"]]},
  {"name": "Electronics & Tech", "stores": [["B&H Photo", "bhphotovideo.com"], ["Back Market", "backmarket.com"], ["Corsair", "corsair.com"], ["Govee", "govee.com"], ["HyperX", "hyperx.com"], ["Keychron", "keychron.com"], ["Logitech", "logitech.com"], ["Meta", "meta.com"], ["OHsnap", "ohsnap.com"], ["Oura", "ouraring.com"], ["Quad Lock", "quadlockcase.com"], ["Sonos", "sonos.com"], ["Sony", "sony.com"], ["SteelSeries", "steelseries.com"]]},
  {"name": "Outdoor & Activewear", "stores": [["Alo Yoga", "aloyoga.com"], ["Arc'teryx", "arcteryx.com"], ["Benchmade", "benchmade.com"], ["DFYNE", "dfyne.com"], ["Gymshark", "gymshark.com"], ["Lululemon", "lululemon.com"], ["O'Neill", "oneill.com"], ["Patagonia", "patagonia.com"], ["Salomon", "salomon.com"], ["The North Face", "thenorthface.com"]]},
  {"name": "Sports & Golf", "stores": [["Callaway", "callawaygolf.com"], ["Dick's Sporting Goods", "dickssportinggoods.com"], ["Golf Galaxy", "golfgalaxy.com"], ["Titleist", "titleist.com"]]},
  {"name": "Beauty & Wellness", "stores": [["Aesop", "aesop.com"], ["Carpe", "mycarpe.com"], ["Chanel", "chanel.com"], ["FragranceNet", "fragrancenet.com"], ["iHerb", "iherb.com"], ["Sephora", "sephora.com"], ["Ultima", "ultimareplenisher.com"]]},
  {"name": "Suits & Menswear", "stores": [["Bonobos", "bonobos.com"], ["Brooks Brothers", "brooksbrothers.com"], ["Peter Millar", "petermillar.com"], ["Suitsupply", "suitsupply.com"]]},
  {"name": "Eyewear", "stores": [["Oakley", "oakley.com"], ["Ray-Ban", "ray-ban.com"]]},
  {"name": "Home & Office", "stores": [["Bed Bath & Beyond", "bedbathandbeyond.com"], ["Brooklinen", "brooklinen.com"], ["Hedley & Bennett", "hedleyandbennett.com"], ["Nectar Sleep", "nectarsleep.com"], ["Staples", "staples.com"]]},
  {"name": "Auto", "stores": [["RockAuto", "rockauto.com"], ["Valvetronic", "valvetronicdesigns.com"]]},
  {"name": "Marketplaces", "stores": [["Amazon", "amazon.com"], ["eBay", "ebay.com"], ["Instacart", "instacart.com"]]},
];

// [store, amount, orderedOn, status, person, resolvedOn]
export const ORDERS = [
  ["FragranceNet", 328.0, "2026-11-28", "ordered", "Abram", null],
  ["Uniqlo", 384.34, "2026-11-27", "ordered", "Alex", null],
  ["J.Crew", 308.93, "2026-11-24", "ordered", "Jaxon", null],
  ["Lululemon", 258.18, "2026-11-24", "ordered", "Jaxon", null],
  ["FragranceNet", 224.14, "2026-11-24", "ordered", "Jaxon", null],
  ["The North Face", 292.11, "2026-11-24", "ordered", "Jaxon", null],
  ["Banana Republic", 196.13, "2026-11-24", "ordered", "Jaxon", null],
  ["Skims", 181.39, "2026-11-24", "ordered", "Jaxon", null],
  ["Bombas", 273.49, "2026-11-24", "ordered", "Jaxon", null],
  ["Nike", 156.57, "2026-11-24", "ordered", "Jaxon", null],
  ["Staples", 342.39, "2026-11-21", "ordered", "Jaxon", null],
  ["Uniqlo", 224.17, "2026-11-21", "credited", "Jaxon", "2026-11-26"],
  ["Urban Outfitters", 155.15, "2026-11-21", "ordered", "Jaxon", null],
  ["FragranceNet", 308.07, "2026-11-20", "ordered", "Alex", null],
  ["Arc'teryx", 856.0, "2026-11-20", "credited", "Alex", "2026-11-27"],
  ["Bombas", 403.01, "2026-11-16", "credited", "Alex", "2026-11-23"],
  ["Gap", 184.75, "2026-11-15", "credited", "Preston", "2026-11-20"],
  ["Alo Yoga", 440.84, "2026-11-13", "credited", "Preston", "2026-11-22"],
  ["Uniqlo", 143.92, "2026-11-11", "credited", "Preston", "2026-11-18"],
  ["Elwood", 262.28, "2026-09-11", "credited", "Preston", null],
  ["Staples", 250.38, "2026-09-11", "credited", "Preston", "2026-09-24"],
  ["Abercrombie & Fitch", 291.9, "2026-09-06", "failed", "Preston", "2026-09-12"],
  ["Peter Millar", 415.16, "2026-09-03", "credited", "Preston", "2026-09-14"],
  ["Ralph Lauren", 714.75, "2026-09-03", "credited", "Preston", "2026-09-08"],
  ["Bombas", 310.0, "2026-09-01", "credited", "Preston", "2026-09-11"],
  ["Sonos", 202.23, "2026-08-03", "credited", "Preston", "2026-08-10"],
  ["Urban Outfitters", 306.56, "2026-08-03", "credited", "Preston", "2026-08-13"],
  ["Nectar Sleep", 1523.68, "2026-07-26", "credited", "Preston", "2026-07-29"],
  ["Ralph Lauren", 417.3, "2026-07-25", "credited", "Abram", "2026-07-29"],
  ["Nike", 368.14, "2026-06-27", "credited", "Isaac", "2026-07-21"],
  ["Amazon", 121.96, "2026-06-25", "credited", "Preston", "2026-06-27"],
  ["Skims", 265.36, "2026-06-22", "credited", "Isaac", "2026-07-06"],
  ["Target", 192.59, "2026-06-20", "failed", "Preston", "2026-06-23"],
  ["Olukai", 149.8, "2026-06-20", "credited", "Preston", "2026-06-27"],
  ["Oakley", 195.2, "2026-06-20", "credited", "Preston", "2026-07-14"],
  ["Kane Footwear", 98.98, "2026-06-20", "credited", "Preston", "2026-07-06"],
  ["Uniqlo", 135.0, "2026-06-05", "credited", "Preston", "2026-06-16"],
  ["Dick's Sporting Goods", 453.0, "2026-05-15", "failed", "Preston", "2026-05-22"],
  ["Lululemon", 426.0, "2026-05-15", "credited", "Preston", "2026-05-26"],
  ["Nike", 271.72, "2026-05-09", "credited", "Alex", "2026-05-20"],
  ["Dick's Sporting Goods", 181.89, "2026-05-09", "credited", "Alex", "2026-05-18"],
  ["Nike", 374.0, "2026-05-03", "credited", "Preston", "2026-05-07"],
  ["Skims", 248.24, "2026-05-01", "credited", "Preston", "2026-05-11"],
  ["Nespresso", 197.39, "2026-04-01", "failed", "Preston", "2026-04-08"],
  ["H&M", 156.32, "2026-03-23", "credited", "Preston", "2026-03-27"],
  ["Uniqlo", 106.0, "2026-03-23", "credited", "Preston", "2026-04-01"],
  ["Lululemon", 344.54, "2026-03-03", "credited", "Preston", "2026-03-08"],
  ["Nike", 279.27, "2026-02-26", "credited", "Preston", "2026-03-05"],
];
