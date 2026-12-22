// Stands in for Claude, Telegram and Job Watcher so that n8n runs the real workflow offline.
import { createServer } from "node:http";
import { applications, emails } from "../demo.mjs";

export const KEYS = { claude: "demo-claude-key", jobWatcher: "demo-job-watcher-key", telegram: "demo-telegram-token" };
let apps, sent, asked;
const reset = () => { apps = applications(); sent = []; asked = 0; };
reset();

createServer((request, response) => {
  let body = "";
  request.on("data", chunk => { body += chunk; });
  request.on("end", () => {
    const reply = (status, data) => { response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify(data)); };
    const url = new URL(request.url, "http://localhost");
    if (url.pathname === "/state") return reply(200, { apps, sent, asked });
    if (url.pathname === "/reset") { reset(); return reply(200, {}); }

    if (url.pathname === "/v1/messages") {
      if (request.headers["x-api-key"] !== KEYS.claude) return reply(401, {});
      asked += 1;
      const content = JSON.parse(body).messages[0].content;
      const mail = emails.find(m => content.startsWith(`From: ${m.from}\nSubject: ${m.subject}\n`));
      return reply(200, { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(mail.answer) }] });
    }
    if (url.pathname === `/bot${KEYS.telegram}/sendMessage`) {
      sent.push(JSON.parse(body));
      return reply(200, { ok: true, result: { message_id: sent.length } });
    }
    if (url.pathname.startsWith("/api/applications")) {
      if (request.headers.authorization !== `Bearer ${KEYS.jobWatcher}`) return reply(401, { detail: "Sign in to continue" });
      if (request.method === "GET") {
        const offset = Number(url.searchParams.get("offset") ?? 0);
        return reply(200, { items: apps.slice(offset, offset + Number(url.searchParams.get("limit"))), total: apps.length });
      }
      const app = apps.find(a => a.job_key === decodeURIComponent(url.pathname.split("/")[3]));
      const change = JSON.parse(body);
      if (!app || app.version !== change.version) return reply(409, { detail: "Changed elsewhere" });
      Object.assign(app, { status: change.status, version: app.version + 1 });
      return reply(200, app);
    }
    reply(404, {});
  });
}).listen(9911, "127.0.0.1");
