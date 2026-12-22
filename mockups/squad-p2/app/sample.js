/* Squad Phase 2 prototype · sample customizations for the nine members. Fictional choices, made up to show the range
   (a theme, an uploaded banner, the default look, a long display name, zero orders). Pictures are drawn artwork. */
window.P2SAMPLE = () => {
  const A = window.ART;
  const pic = (kind, c1, c2) => A.abstract(kind, c1, c2);
  return {
    Preston: { theme: "midnight", frame: "gold", pic: pic("box", "#0a84ff", "#1d2a55"), bio: "Keeps the list honest. Tracking numbers are a love language." },
    Abram: { banner: A.photo(1500, 500, 31).toDataURL("image/jpeg", .8), bannerNote: "Uploaded photo", accent: "#bf5af2", frame: "holo", pic: pic("planet", "#7d5cff", "#bf5af2"), bio: "Orders at 2am, forgets by 9am, delighted by 5pm." },
    Alex: { theme: "aurora", frame: "aurora", pic: pic("peak", "#12a150", "#0f766e"), bio: "Here for the deals. Mostly the deals." },
    Isaac: { theme: "sunset", frame: "none", pic: pic("sun", "#ff8a5b", "#a3307a") },
    Jaxon: { display: "Jax", theme: "crimson", frame: "carbon", pic: pic("sneaker", "#e6335a", "#7f0d1d"), bio: "Sneakers first, questions later." },
    Caleb: { theme: "ocean", frame: "chrome", pic: pic("wave", "#0ea5e9", "#07406b"), bio: "Free shipping or it didn't happen." },
    Kadyn: { theme: "champagne", frame: "silver", bio: "Quality over quantity." },
    Simon: {},
    Logan: { display: "Logan the Magnificent", theme: "cyber", frame: "neon", pic: pic("bolt", "#06b6d4", "#1e3a8a") },
  };
};
