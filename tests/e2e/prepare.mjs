// Writes what n8n imports for the test: the real workflow, with the demo emails in
// place of Gmail and every address pointing at the mock.
import { readFileSync, writeFileSync } from "node:fs";
import { emails } from "../demo.mjs";

const mock = "http://127.0.0.1:9911";
const out = process.argv[2];
const credentials = [
  { id: "demoImap", name: "Gmail", type: "imap", data: { user: "demo@example.com", password: "demo", host: "127.0.0.1", port: 9993, secure: false } },
  { id: "demoClaude", name: "Claude", type: "anthropicApi", data: { apiKey: "demo-claude-key", url: mock } },
  { id: "demoJobWatcher", name: "Job Watcher", type: "httpBearerAuth", data: { token: "demo-job-watcher-key" } },
  { id: "demoTelegram", name: "Telegram", type: "telegramApi", data: { accessToken: "demo-telegram-token", baseUrl: mock } },
];
writeFileSync(`${out}/credentials.json`, JSON.stringify(credentials));

for (const mode of ["trial", "live"]) {
  const workflow = JSON.parse(readFileSync(new URL("../../workflow/gmail-job-watcher.json", import.meta.url)));
  const mails = emails.map(({ answer, ...json }) => ({ json }));
  for (const node of workflow.nodes) {
    if (node.name === "New email in Gmail")
      Object.assign(node, { type: "n8n-nodes-base.code", typeVersion: 2, parameters: { mode: "runOnceForAllItems", jsCode: `return ${JSON.stringify(mails)};` } });
    if (node.name === "Settings") {
      const values = { trial_mode: mode === "trial", telegram_chat_id: "42", job_watcher_url: mock };
      for (const setting of node.parameters.assignments.assignments) setting.value = values[setting.name] ?? setting.value;
    }
    if (node.parameters.url === "https://api.anthropic.com/v1/messages") node.parameters.url = `${mock}/v1/messages`;
    if (node.parameters.nodeCredentialType) node.credentials = { anthropicApi: { id: "demoClaude", name: "Claude" } };
    if (node.parameters.genericAuthType) node.credentials = { httpBearerAuth: { id: "demoJobWatcher", name: "Job Watcher" } };
    if (node.type.endsWith(".telegram")) node.credentials = { telegramApi: { id: "demoTelegram", name: "Telegram" } };
  }
  workflow.nodes.push({ id: "start", name: "Start", type: "n8n-nodes-base.manualTrigger", typeVersion: 1, position: [-220, 0], parameters: {} });
  workflow.connections.Start = { main: [[{ node: "New email in Gmail", type: "main", index: 0 }]] };
  writeFileSync(`${out}/${mode}.json`, JSON.stringify([{ ...workflow, id: `demo-${mode}`, name: `Demo ${mode}` }]));
}
