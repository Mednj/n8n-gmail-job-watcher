// Puts the code in src/ into the workflow n8n imports: workflow/gmail-job-watcher.json.
// "--check" fails when that file is out of date or holds something that must stay private.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const target = "workflow/gmail-job-watcher.json";

const request = {
  model: "claude-haiku-5-5",
  max_tokens: 2000,
  system: read("src/claude-instructions.txt").trim(),
  output_config: { effort: "low", format: { type: "json_schema", schema: JSON.parse(read("src/claude-answer.schema.json")) } },
};
const source = name => read(`src/${name}`).replace("/*REQUEST*/", () => JSON.stringify(request, null, 2));

export function build() {
  const workflow = JSON.parse(read("src/workflow.template.json"));
  for (const node of workflow.nodes) {
    const code = node.parameters.jsCode;
    if (code?.startsWith("@@")) node.parameters.jsCode = code.slice(2).split(" + ").map(source).join("\n");
  }
  return JSON.stringify(workflow, null, 2) + "\n";
}

export function privateData(text) {
  const rules = {
    "a private network address": /\b(192\.168|10\.\d+|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d+(\.\d+)?\b/,
    "a Claude key": /sk-ant-/,
    "a Job Watcher key": /jwa_[\w-]{20,}/,
    "a Telegram token": /\b\d{8,10}:[\w-]{30,}\b/,
    "a Telegram chat ID": /"telegram_chat_id",\s*"value":\s*"-?\d+"/,
    "a stored credential": /"credentials":\s*\{/,
  };
  return Object.entries(rules).filter(([, rule]) => rule.test(text)).map(([name]) => name);
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const built = build();
  const found = privateData(built);
  if (found.length) { console.error(`The workflow contains ${found.join(", ")}.`); process.exit(1); }
  if (process.argv.includes("--check")) {
    if (read(target) !== built) { console.error(`${target} is out of date: run "npm run build".`); process.exit(1); }
    console.log(`${target} is up to date and holds no private data.`);
  } else {
    writeFileSync(new URL(target, root), built);
    console.log(`Wrote ${target}.`);
  }
}
