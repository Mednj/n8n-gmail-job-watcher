import assert from "node:assert/strict";
import { test } from "node:test";
import { merge, sameNodes } from "../scripts/merge.mjs";
import { workflow } from "./helpers.mjs";

const types = { "New email in Gmail": "imap", "Claude reads the email": "anthropicApi", "Get my applications": "httpBearerAuth",
  "Set status to rejected": "httpBearerAuth", "Tell me on Telegram": "telegramApi", "Tell me on Telegram (done)": "telegramApi" };
const live = () => {
  const copy = { ...structuredClone(workflow), id: "abc", name: "My name", active: true, staticData: { "node:New email in Gmail": { lastMessageUid: 42 } } };
  for (const node of copy.nodes) if (types[node.name]) node.credentials = { [types[node.name]]: { id: `id-${types[node.name]}`, name: "x" } };
  const settings = copy.nodes.find(n => n.name === "Settings").parameters.assignments.assignments;
  settings.find(s => s.name === "trial_mode").value = false;
  settings.find(s => s.name === "telegram_chat_id").value = "42";
  return copy;
};
const setting = (w, name) => w.nodes.find(n => n.name === "Settings").parameters.assignments.assignments.find(s => s.name === name).value;

test("a release keeps the keys, the settings and the place in the mailbox", () => {
  const next = merge(live(), workflow);
  assert.equal(next.id, "abc");
  assert.equal(setting(next, "trial_mode"), false);
  assert.equal(setting(next, "telegram_chat_id"), "42");
  assert.equal(next.staticData["node:New email in Gmail"].lastMessageUid, 42);
  for (const [name, type] of Object.entries(types)) assert.equal(next.nodes.find(n => n.name === name).credentials[type].id, `id-${type}`);
});
test("a release brings the new code", () => {
  const old = live();
  old.nodes.find(n => n.name === "Read the answer").parameters.jsCode = "return [];";
  assert.ok(!sameNodes(old, merge(old, workflow)));
  assert.ok(sameNodes(live(), merge(live(), workflow)));
});
test("a new step reuses the saved key of the same kind", () => {
  const release = structuredClone(workflow);
  release.nodes.push({ ...structuredClone(release.nodes.find(n => n.name === "Tell me on Telegram")), name: "New step" });
  assert.equal(merge(live(), release).nodes.at(-1).credentials.telegramApi.id, "id-telegramApi");
});
test("a missing key stops the release", () => {
  const old = live();
  for (const node of old.nodes) if (node.credentials?.telegramApi) delete node.credentials;
  assert.throws(() => merge(old, workflow), /needs a telegramApi credential/);
});
