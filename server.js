#!/usr/bin/env node
// LongTail Scout — zero-dependency server + CLI.
//   node server.js            -> web UI on :8787
//   node server.js scout      -> JSON brief to stdout
//   node server.js memo <solana-token-address>
const http = require("http"), fs = require("fs"), path = require("path");
const { scout, memo } = require("./src/agent");

if (process.argv[2] === "scout") { scout().then(r => console.log(JSON.stringify(r, null, 2))); }
else if (process.argv[2] === "memo") { memo(process.argv[3] || "").then(r => console.log(JSON.stringify(r, null, 2))); }
else {
  const html = fs.readFileSync(path.join(__dirname, "public/index.html"));
  http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");
    const json = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
    try {
      if (u.pathname === "/") { res.writeHead(200, { "content-type": "text/html" }); res.end(html); }
      else if (u.pathname === "/api/scout") json(200, await scout());
      else if (u.pathname === "/api/memo") json(200, await memo(u.searchParams.get("address") || ""));
      else if (u.pathname === "/health") json(200, { ok: true });
      else json(404, { error: "not found" });
    } catch (e) { json(502, { error: e.message }); }
  }).listen(process.env.PORT || 8787, () => console.log(`LongTail Scout http://localhost:${process.env.PORT || 8787}`));
}
