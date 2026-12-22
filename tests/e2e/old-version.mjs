// An older, already configured version of the workflow, as the server would have it.
import { readFileSync, writeFileSync } from "node:fs";
const workflow = JSON.parse(readFileSync(new URL("../../workflow/gmail-job-watcher.json", import.meta.url)));
const keys = { imap: "demoImap", anthropicApi: "demoClaude", httpBearerAuth: "demoJobWatcher", telegramApi: "demoTelegram" };
for (const node of workflow.nodes) {
  const type = node.type.endsWith("emailReadImap") ? "imap" : node.type.endsWith("telegram") ? "telegramApi"
    : node.parameters.nodeCredentialType ?? node.parameters.genericAuthType;
  if (type) node.credentials = { [type]: { id: keys[type], name: type } };
  if (node.name === "Read the answer") node.parameters.jsCode = "return [];";
  if (node.name === "Settings") for (const s of node.parameters.assignments.assignments) {
    if (s.name === "telegram_chat_id") s.value = "42";
    if (s.name === "trial_mode") s.value = false;
  }
}
writeFileSync(process.argv[2], JSON.stringify([{ ...workflow, id: "demo-old",
  staticData: { "node:New email in Gmail": { lastMessageUid: 42 } } }]));
