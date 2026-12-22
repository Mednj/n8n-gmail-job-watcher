import assert from "node:assert/strict";
import { test } from "node:test";
import { build, privateData } from "../scripts/build.mjs";
import { applications, emails } from "./demo.mjs";
import { node, run, workflow } from "./helpers.mjs";

const settings = trial => ({ Settings: [{ trial_mode: trial, job_watcher_link: "https://jobs.example" }] });
const kept = run("Keep application emails", emails);
const claude = data => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(data) }] });
const answers = kept.map(mail => claude(emails.find(e => e.subject === mail.subject && e.from === mail.from).answer));
const read = run("Read the answer", answers, { "Keep application emails": kept });
const decide = (mails, trial = false, pages = [{ items: applications() }]) =>
  run("Match email to application", pages, { ...settings(trial), "Read the answer": mails });

test("only emails that look like application replies reach Claude", () => {
  assert.equal(kept.length, emails.length - 2);
  assert.ok(!kept.some(mail => /shop|linkedin/i.test(mail.from)));
});
test("replies sent from a 'jobalerts' subdomain are kept", () => {
  const mail = { ...emails[0], from: "Tarvos <recruiting@jobalerts.tarvos.example>" };
  assert.equal(run("Keep application emails", [mail]).length, 1);
});
test("HTML emails are turned into text and links are removed", () => {
  const [mail] = run("Keep application emails", [{ ...emails[3], textHtml: emails[3].textHtml + "<p>https://track.example/x</p>" }]);
  const text = mail.request.messages[0].content;
  assert.match(text, /schedule an interview about/);
  assert.doesNotMatch(text, /<b>|<p>|track\.example|p\{\}/);
});
test("Claude is asked for the cheapest model and a fixed answer form", () => {
  const { request } = kept[0];
  assert.equal(request.model, "claude-haiku-5-5");
  assert.equal(request.output_config.format.type, "json_schema");
  assert.match(request.system, /silence after some weeks means no is only a possibility/);
});
test("confirmations and unrelated emails end here", () => {
  assert.deepEqual(read.map(m => m.outcome), ["rejected", "rejected", "rejected", "interview", "rejected", "rejected"]);
});
test("an unusable answer from Claude becomes a message, never an update", () => {
  for (const bad of [{ error: "overloaded" }, claude({ outcome: "delete everything" }), { stop_reason: "max_tokens", content: [] }]) {
    const [mail] = run("Read the answer", [bad], { "Keep application emails": [kept[0]] });
    assert.equal(mail.outcome, "unreadable");
    const [message] = decide([mail]);
    assert.equal(message.apply, false);
    assert.match(message.text, /Could not read this email/);
  }
});
test("clear rejections are updated, the rest is only reported", () => {
  const out = decide(read);
  assert.deepEqual(out.filter(m => m.apply).map(m => m.update.map(u => u.job_key)), [["demo:1"], ["demo:3", "demo:4"]]);
  assert.match(out.find(m => /Halvek/.test(m.text)).text, /Could be:[\s\S]*AWS[\s\S]*Azure/);
  assert.match(out.find(m => /Ostrelle/.test(m.text)).text, /<b>Interview<\/b>[\s\S]*Matches:/);
  // Already rejected, or not tracked: nothing to say outside trial mode.
  assert.ok(!out.some(m => /Perlune|Inconnue/.test(m.text)));
});
test("trial mode never updates and says what it would do", () => {
  const out = decide(read, true);
  assert.equal(out.length, read.length);
  assert.ok(out.every(m => m.apply === false && m.text.startsWith("🧪 Trial")));
});
test("an application sent after the email is not matched", () => {
  const mail = { subject: "s", from: "f", date: "2026-12-10", outcome: "rejected", company: ["Tarvos"], title: "SRE Intern" };
  assert.equal(decide([mail]).length, 0);
  assert.equal(decide([{ ...mail, date: "2026-12-20" }])[0].apply, true);
});
test("companies with similar names are not confused", () => {
  const mail = { subject: "s", from: "f", date: "2026-12-18", outcome: "rejected", company: ["Ostrel"], title: "Comptable" };
  assert.ok(decide([mail]).every(m => !m.apply));
});
test("when Job Watcher does not answer, the message says so", () => {
  const [message] = decide([read[0]], false, [{ error: "refused" }]);
  assert.equal(message.apply, false);
  assert.match(message.text, /Job Watcher did not answer/);
});
test("text from an email cannot inject formatting into the Telegram message", () => {
  const [message] = decide([{ ...read[0], subject: '<a href="x">hi</a>' }], true);
  assert.match(message.text, /&lt;a href/);
});
test("a failed update is reported as failed", () => {
  const lines = run("One line per update", decide(read).filter(m => m.apply));
  assert.equal(lines.length, 3);
  const done = run("Check the updates", [{ status: "rejected" }, { status: "rejected" }, { detail: "conflict" }], { "One line per update": lines });
  assert.equal(done.length, 2);
  assert.doesNotMatch(done[0].text, /NOT updated/);
  assert.match(done[1].text, /NOT updated[\s\S]*Corvane/);
});
test("the workflow starts in trial mode and does not store email contents", () => {
  const value = name => node("Settings").parameters.assignments.assignments.find(a => a.name === name).value;
  assert.equal(value("trial_mode"), true);
  assert.equal(workflow.settings.saveDataSuccessExecution, "none");
  assert.equal(workflow.active, false);
});
test("the committed workflow matches src/ and private data is detected", () => {
  assert.equal(JSON.stringify(JSON.parse(build())), JSON.stringify(workflow));
  assert.deepEqual(privateData(build()), []);
  assert.equal(privateData('http://192.168.1.2:8000 "credentials": {').length, 2);
});
