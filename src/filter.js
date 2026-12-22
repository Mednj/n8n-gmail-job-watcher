// What Claude is asked. The answer must fit this exact form.
const REQUEST = /*REQUEST*/;
// Keeps only emails that look like an answer to an application. Everything else stops
// here and is never sent to the AI.
const IGNORE = /@(emails\.hellowork\.com|linkedin\.com|e\.linkedin\.com)|jobalerts-noreply|noreply@medium\.com|yndevs\.com/i;
const TOPIC = /candidature|postul|recrut|application|applying|applied|internship|entretien|interview|stage\b|hiring|talent/i;
const decode = s => s.replace(/&nbsp;|&#160;/g, " ").replace(/&(rsquo|lsquo|#39|#8217|apos);/g, "'")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&([aeiouc])(acute|grave|circ|uml|cedil);/gi, (m, l, k) =>
    (l + { acute: "\u0301", grave: "\u0300", circ: "\u0302", uml: "\u0308", cedil: "\u0327" }[k.toLowerCase()]).normalize("NFC"));
const plain = html => html.replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ");
const out = [];
for (const [index, item] of $input.all().entries()) {
  const mail = item.json;
  const from = String(mail.from ?? "");
  const subject = String(mail.subject ?? "");
  let body = String(mail.textPlain || "");
  if (body.trim().length < 40 || /<\/?(p|td|div)\b/i.test(body)) body = plain(body.trim().length < 40 ? String(mail.textHtml || "") : body);
  body = decode(body).replace(/https?:\/\/\S+/g, "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  if (IGNORE.test(from) || !TOPIC.test(subject + "\n" + body)) continue;
  const date = new Date(mail.date ?? Date.now());
  out.push({ json: {
    from, subject,
    date: (isNaN(date) ? new Date() : date).toISOString().slice(0, 10),
    request: { ...REQUEST, messages: [{ role: "user", content: `From: ${from}\nSubject: ${subject}\n\n${body.slice(0, 4000)}` }] },
  }, pairedItem: { item: index } });
}
return out;
