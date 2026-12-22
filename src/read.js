// Reads Claude's answer. Its content only ever fills these fields: an email cannot make
// the workflow do anything else, whatever is written in it.
const OUTCOMES = ["rejected", "interview", "offer", "received", "other"];
const mails = $("Keep application emails").all();
const out = [];
for (const [index, item] of $input.all().entries()) {
  const mail = mails[index].json;
  let answer = null;
  try {
    if (item.json.stop_reason === "end_turn") {
      const data = JSON.parse(item.json.content.find(part => part.type === "text").text);
      const outcome = String(data.outcome).toLowerCase();
      if (OUTCOMES.includes(outcome)) answer = {
        outcome,
        company: (data.companies || []).map(c => String(c).trim()).filter(Boolean).slice(0, 4),
        title: String(data.job_title || "").trim() || null,
      };
    }
  } catch (error) { answer = null; }
  answer = answer || { outcome: "unreadable", company: [], title: null };
  if (answer.outcome === "received" || answer.outcome === "other") continue;
  out.push({ json: { subject: mail.subject, from: mail.from, date: mail.date, ...answer }, pairedItem: { item: index } });
}
return out;
