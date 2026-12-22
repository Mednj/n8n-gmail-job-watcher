// Runs the code of an n8n Code node outside n8n, with n8n's $input and $("Node") filled in.
import { readFileSync } from "node:fs";

const workflow = JSON.parse(readFileSync(new URL("../workflow/gmail-job-watcher.json", import.meta.url)));
export const node = name => workflow.nodes.find(n => n.name === name);
export { workflow };

const box = list => ({ all: () => list, first: () => list[0] });
export function run(name, input, others = {}) {
  const wrap = list => list.map(json => ({ json }));
  const lookup = other => box(wrap(others[other] ?? (() => { throw new Error(`No data for ${other}`); })()));
  return new Function("$input", "$", node(name).parameters.jsCode)(box(wrap(input)), lookup).map(item => item.json);
}
