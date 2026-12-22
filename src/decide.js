
// ---- Decide what to do with each email ----
const settings = $("Settings").first().json;
const trial = settings.trial_mode !== false;
const pages = $input.all().map(item => item.json);
const reachable = pages.length > 0 && pages.every(page => Array.isArray(page.items));
const applications = pages.flatMap(page => page.items || []);
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const line = app => `• ${esc(app.title)} – ${esc(app.company)}, ${esc(app.location)} (${esc(app.status)})`;
const LABEL = { rejected: "Rejection", interview: "Interview", offer: "Offer", unreadable: "Could not read this email" };
const page = `${settings.job_watcher_link}`;
const out = [];
for (const [index, item] of $("Read the answer").all().entries()) {
  const mail = item.json;
  const head = `${trial ? "🧪 Trial – nothing was changed\n" : ""}<b>${LABEL[mail.outcome]}</b>: ${esc(mail.subject)}\nFrom: ${esc(mail.from)}`;
  const send = (text, update = []) => out.push({ json: { text: `${head}\n\n${text}`.slice(0, 3900), update, apply: !trial && update.length > 0 }, pairedItem: { item: index } });
  if (mail.outcome === "unreadable") { send("Please check it yourself."); continue; }
  if (!reachable) { send("Job Watcher did not answer, so I could not look for the application."); continue; }
  const { decision, update, matches } = matchEmail(mail, applications);
  const best = matches[0];
  const wanted = `Read as: ${esc(mail.company.join(" / ") || "no company")} – ${esc(mail.title || "no job title")}`;
  if (decision === "auto" && mail.outcome === "rejected") {
    send(`${trial ? "Would mark as rejected" : "Marked as rejected"}:\n${update.map(app => line(app).replace(/ \([^()]*\)$/, "")).join("\n")}`,
      update.map(app => ({ job_key: app.job_key, version: app.version, name: `${app.title} – ${app.company}` })));
  } else if (decision === "none") {
    // Without a match, only say so while testing, or when the news is good.
    if (trial || mail.outcome !== "rejected") send(`${wanted}\nNo matching application in Job Watcher.`);
  } else if (mail.outcome === "rejected" && best.app.status === "rejected" && best.company >= RULES.company && best.title >= RULES.title) {
    if (trial) send(`Already marked as rejected:\n${line(best.app)}`);
  } else {
    send(`${wanted}\n${decision === "auto" ? "Matches" : "Could be"}:\n${matches.map(m => line(m.app)).join("\n")}\n\nUpdate it yourself: ${esc(page)}`);
  }
}
return out;
