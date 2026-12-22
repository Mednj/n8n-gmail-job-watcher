// Prepares a release for the running n8n: the code comes from this repository; the
// keys, the Settings values and the place reached in the mailbox come from the server.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const NEEDS = {
  "n8n-nodes-base.emailReadImap": () => "imap",
  "n8n-nodes-base.telegram": () => "telegramApi",
  "n8n-nodes-base.httpRequest": ({ nodeCredentialType, genericAuthType }) => nodeCredentialType ?? genericAuthType,
};

export function merge(live, release) {
  const next = structuredClone(release);
  const before = new Map(live.nodes.map(node => [node.name, node]));
  for (const node of next.nodes) {
    const old = before.get(node.name);
    const type = NEEDS[node.type]?.(node.parameters);
    if (type) {
      const holder = old?.credentials?.[type] ? old : live.nodes.find(other => other.credentials?.[type]);
      if (!holder) throw new Error(`"${node.name}" needs a ${type} credential: add it in n8n first.`);
      node.credentials = { [type]: holder.credentials[type] };
    }
    if (node.name === "Settings" && old) {
      const kept = new Map(old.parameters.assignments.assignments.map(setting => [setting.name, setting.value]));
      for (const setting of node.parameters.assignments.assignments)
        if (kept.has(setting.name)) setting.value = kept.get(setting.name);
    }
  }
  // Without this, n8n would read today's emails a second time.
  if (live.staticData) next.staticData = live.staticData;
  return { ...next, id: live.id, name: live.name, active: false };
}

// True when n8n runs exactly what was released. n8n adds settings of its own: those are ignored.
const sorted = value => Array.isArray(value) ? value.map(sorted) : value && typeof value === "object"
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])])) : value;
export const same = (running, released) => {
  const pick = workflow => JSON.stringify(sorted({
    nodes: workflow.nodes.map(({ name, type, parameters, credentials }) =>
      ({ name, type, parameters, credentials: Object.fromEntries(Object.entries(credentials ?? {}).map(([k, v]) => [k, v.id])) }))
      .sort((x, y) => (x.name < y.name ? -1 : 1)),
    connections: workflow.connections,
    settings: Object.fromEntries(Object.keys(released.settings ?? {}).map(key => [key, workflow.settings?.[key]])),
  }));
  return pick(running) === pick(released);
};

const load = path => { const data = JSON.parse(readFileSync(path, "utf8")); return Array.isArray(data) ? data[0] : data; };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, a, b, out] = process.argv.slice(2);
  if (command === "merge") writeFileSync(out, JSON.stringify([merge(load(a), load(b))]));
  else if (command === "same") process.exit(same(load(a), load(b)) ? 0 : 1);
  else process.exit(2);
}
