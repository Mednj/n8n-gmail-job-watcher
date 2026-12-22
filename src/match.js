// Step 5: match one application email to one Job Watcher application.
// Plain JavaScript with no dependencies, so it can be pasted into an n8n Code node.
// It never updates anything: it returns "auto", "ask" or "none" with the likely matches.
const RULES = { company: 0.8, title: 0.8, gap: 0.15, related: 0.3, otherCompany: 0.9, lateDays: 3 };
const COMPANY_NOISE = new Set("sa sas sasu snc se group groupe france the of et and recrutement recruitment team equipe".split(" "));
const TITLE_NOISE = new Set(("stage stagiaire intern internship alternance alternant apprenti pfe fin etudes etude final year " +
  "h f x m d nb hf fh mois de du des d la le les l un une en et a au aux pour the of and for in sur poste offre").split(" "));
const fold = s => (s || "").normalize("NFKD").replace(/[\u0300-\u036f\u200b]/g, "").replace(/œ/g, "oe").toLowerCase();
const words = s => fold(s).replace(/full[ -]stack/g, "fullstack").replace(/·/g, "").replace(/\((?:e|se|euse|trice|ne)\)/g, "").match(/[a-z0-9+#]+/g) || [];
const stem = w => ({ intelligence: "ia", ai: "ia", artificielle: "", engineer: "ingeni", developer: "develo" }[w] ??
  (w.length > 6 ? w.slice(0, 6) : w.replace(/s$/, "")));
const companyWords = s => { const all = words(s).filter(w => !/^\d+$/.test(w)); const k = all.filter(w => !COMPANY_NOISE.has(w)); return k.length ? k : all; };
const titleWords = s => [...new Set(words(s).filter(w => !TITLE_NOISE.has(w) && !/^20\d\d$/.test(w)).map(stem).filter(Boolean))];

function companyScore(a, b) {
  const x = companyWords(a), y = companyWords(b);
  if (!x.length || !y.length) return 0;
  if (x.join("") === y.join("")) return 1;
  const [small, big] = x.length <= y.length ? [x, y] : [y, x];
  const same = (u, v) => u === v || (Math.min(u.length, v.length) >= 5 &&
    Math.min(u.length, v.length) / Math.max(u.length, v.length) >= 0.75 && (u.startsWith(v) || v.startsWith(u)));
  return small.filter(u => big.some(v => same(u, v))).length === small.length ? 0.9 : 0;
}
// Rare words ("kubernetes") count more than common ones ("data") in this person's own list.
function titleScore(a, b, weight) {
  const x = titleWords(a), y = titleWords(b);
  if (!x.length || !y.length) return 0;
  const sum = list => list.reduce((t, w) => t + weight(w), 0);
  const common = sum(x.filter(w => y.includes(w)));
  return (2 * common) / (sum(x) + sum(y));
}
const daysAfter = (a, b) => (Date.parse(a) - Date.parse(b)) / 864e5;
const place = s => words(s).filter(w => !/^\d+$/.test(w) && w !== "france").join(" ");
const CLOSED = new Set(["rejected", "withdrawn", "accepted"]);

// email: { date: "2026-12-19", company: "Nordane" or ["Corvane", "Groupe Corvane"], title: "..." or null }
// application: { key, company, title, location, status, applied_on: "2026-12-07" }
function matchEmail(email, applications) {
  const df = {};
  for (const app of applications) for (const w of titleWords(app.title)) df[w] = (df[w] || 0) + 1;
  const weight = w => 1 + Math.log((applications.length + 1) / ((df[w] || 0) + 1));
  const distinctive = titleWords(email.title).length >= 3;
  const ranked = applications
    // An answer cannot be about a later application (tracking is sometimes a few days late).
    .filter(app => !email.date || !app.applied_on || daysAfter(app.applied_on, email.date) <= RULES.lateDays)
    .map(app => {
      const company = Math.max(0, ...[].concat(email.company || []).map(c => companyScore(c, app.company)));
      return { app, company, title: titleScore(email.title, app.title, weight) };
    })
    .filter(r => r.company >= RULES.company
      ? !email.title || r.title >= RULES.related
      : distinctive && r.title >= RULES.otherCompany)
    .sort((a, b) => (b.company >= RULES.company) - (a.company >= RULES.company) || b.title - a.title);
  if (!ranked.length) return { decision: "none", update: [], matches: [] };
  const best = ranked[0];
  // One job posted on two boards is tracked twice: treat same title and place as one job.
  const twin = r => r.company >= RULES.company && Math.abs(r.title - best.title) < 0.01 &&
    titleScore(r.app.title, best.app.title, weight) > 0.99 && place(r.app.location) === place(best.app.location);
  const same = ranked.filter(twin), rival = ranked.find(r => !twin(r) && r.company >= RULES.company);
  const clear = email.title && best.company >= RULES.company && best.title >= RULES.title &&
    (!rival || best.title - rival.title >= RULES.gap) && same.every(r => !CLOSED.has(r.app.status));
  return { decision: clear ? "auto" : "ask", update: clear ? same.map(r => r.app) : [], matches: ranked.slice(0, 5) };
}
