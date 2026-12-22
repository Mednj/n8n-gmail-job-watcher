// Groups the results per email and says clearly when an update failed.
const asked = $("One line per update").all();
const groups = new Map();
$input.all().forEach((item, index) => {
  const change = asked[index].json;
  const group = groups.get(change.mail) || { text: change.text, failed: [] };
  if (item.json.status !== "rejected") group.failed.push(change.name);
  groups.set(change.mail, group);
});
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
return [...groups.values()].map(group => ({ json: { text: group.failed.length
  ? `${group.text}\n\n⚠️ NOT updated, please do it yourself:\n${group.failed.map(esc).join("\n")}` : group.text } }));
