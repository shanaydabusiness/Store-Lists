// Made-up starting data for previews, screenshots and tests: SEED=demo (see db.js). Nobody here is real.
// The stores and categories are the same as the real starting data (server/seed-data.js); the people and orders are not.

export const PEOPLE = [
  {
    "name": "Maya",
    "role": "owner",
    "bg": "linear-gradient(135deg, #7d5cff, #bf5af2)",
    "fg": "#ffffff"
  },
  {
    "name": "Theo",
    "bg": "linear-gradient(135deg, #12a150, #2fc79a)",
    "fg": "#ffffff"
  },
  {
    "name": "Jules",
    "bg": "linear-gradient(135deg, #e6335a, #ff6b8b)",
    "fg": "#ffffff"
  },
  {
    "name": "Rory",
    "bg": "linear-gradient(135deg, #0a84ff, #40c8e0)",
    "fg": "#ffffff"
  },
  {
    "name": "Nina",
    "bg": "linear-gradient(135deg, #e8740c, #ffad33)",
    "fg": "#ffffff"
  }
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

export const ORDERS = [
  ["Zara",115.22,"2026-12-16","credited","Jules","2026-12-20"],
  ["Skims",253.45,"2026-12-06","credited","Maya","2026-12-09"],
  ["Zara",282.97,"2026-12-06","shipped","Theo",null],
  ["Uniqlo",357.93,"2026-12-04","credited","Nina","2026-12-12"],
  ["Gap",88.74,"2026-11-25","shipped","Jules",null],
  ["Lululemon",43.78,"2026-11-24","failed","Theo","2026-12-01"],
  ["Banana Republic",159.61,"2026-11-11","delivered","Maya",null],
  ["Skims",95.29,"2026-11-03","exchange","Maya","2026-11-06"],
  ["H&M",223.17,"2026-11-02","delivered","Jules",null],
  ["Bombas",183.39,"2026-10-12","credited","Theo","2026-10-19"],
  ["Gap",300.65,"2026-09-26","credited","Nina","2026-10-03"],
  ["The North Face",397.89,"2026-09-12","credited","Rory","2026-09-16"],
  ["Urban Outfitters",170.48,"2026-08-15","credited","Rory","2026-08-21"],
  ["The North Face",182.82,"2026-08-14","credited","Rory","2026-08-21"],
  ["Banana Republic",369.56,"2026-08-12","credited","Nina","2026-08-19"],
  ["J.Crew",200.8,"2026-07-21","failed","Maya","2026-07-26"],
  ["Skims",350.68,"2026-07-17","credited","Rory","2026-07-25"],
  ["Skims",153.2,"2026-07-13","failed","Maya","2026-07-16"],
  ["Target",192.62,"2026-07-05","credited","Theo","2026-07-09"],
  ["Urban Outfitters",182.88,"2026-06-27","credited","Jules","2026-07-04"],
  ["Gap",304.56,"2026-05-24","credited","Theo","2026-05-29"],
  ["Madewell",268.93,"2026-04-21","exchange","Nina","2026-04-27"],
  ["Lululemon",180.92,"2026-04-16","delivered","Rory",null],
  ["The North Face",240.65,"2026-04-12","delivered","Rory",null],
  ["Target",279.19,"2026-03-25","credited","Nina","2026-03-30"],
  ["Bombas",82.61,"2026-03-24","credited","Jules","2026-03-29"],
  ["Uniqlo",286.21,"2026-03-11","credited","Jules","2026-03-18"],
  ["Gap",247.88,"2026-02-14","failed","Nina","2026-02-21"],
  ["Nike",138.18,"2026-02-06","credited","Rory","2026-02-10"],
  ["Zara",302.57,"2026-01-25","delivered","Jules",null],
  ["Uniqlo",364.02,"2026-01-25","credited","Maya","2026-02-02"],
  ["Levi's",51.78,"2026-01-21","credited","Maya","2026-01-28"],
  ["Bombas",319.89,"2026-01-12","credited","Rory","2026-01-16"],
  ["Madewell",144.73,"2026-01-09","credited","Theo","2026-01-13"],
  ["J.Crew",373.19,"2026-01-07","exchange","Jules","2026-01-15"],
  ["Nike",43.42,"2026-01-04","credited","Rory","2026-01-07"],
  ["Urban Outfitters",216.17,"2026-01-01","credited","Rory","2026-01-05"],
];
