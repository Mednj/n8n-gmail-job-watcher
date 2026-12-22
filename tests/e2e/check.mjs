import assert from "node:assert/strict";
import { applications } from "../demo.mjs";

const mode = process.argv[2];
const { apps, sent, asked } = await (await fetch("http://127.0.0.1:9911/state")).json();
const changed = apps.filter((app, i) => app.status !== applications()[i].status).map(app => app.job_key);
const texts = sent.map(message => message.text);
console.log(`${mode}: ${asked} emails read by Claude, ${changed.length} applications updated, ${sent.length} Telegram messages`);
assert.equal(asked, 7);
assert.ok(sent.every(message => String(message.chat_id) === "42"));
if (mode === "trial") {
  assert.deepEqual(changed, []);
  assert.equal(texts.length, 6);
  assert.ok(texts.every(text => text.startsWith("🧪 Trial")));
} else {
  assert.deepEqual(changed, ["demo:1", "demo:3", "demo:4"]);
  assert.equal(texts.filter(text => text.includes("Marked as rejected")).length, 2);
  assert.equal(texts.length, 4);
}
