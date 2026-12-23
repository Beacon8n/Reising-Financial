// Small local preview server. Serves the site/ folder only, nothing else.
// It is reachable from this Mac and from devices on the same Wi-Fi while it
// runs. It does not save, log, or forward anything a visitor types.
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = path.join(__dirname, "site");
const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || "0.0.0.0";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8"
};

// Keep in step with the <meta http-equiv="Content-Security-Policy"> in site/index.html.
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
  "font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";

const server = http.createServer((req, res) => {
  const headers = {
    "Content-Security-Policy": CSP,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow"
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, headers);
    return res.end();
  }
  let rel;
  try {
    rel = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch (e) {
    res.writeHead(400, headers);
    return res.end();
  }
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT + path.sep) || !TYPES[path.extname(file)]) {
    res.writeHead(404, headers);
    return res.end("Not found");
  }
  fs.readFile(file, (err, body) => {
    if (err) {
      res.writeHead(404, headers);
      return res.end("Not found");
    }
    headers["Content-Type"] = TYPES[path.extname(file)];
    res.writeHead(200, headers);
    res.end(req.method === "HEAD" ? undefined : body);
  });
});

server.listen(PORT, HOST, () => {
  console.log("\nTerrill questionnaire preview is running. Press Control+C to stop.\n");
  console.log("  On this Mac:    http://localhost:" + PORT + "/");
  if (HOST === "0.0.0.0") {
    for (const list of Object.values(os.networkInterfaces())) {
      for (const net of list || []) {
        if (net.family === "IPv4" && !net.internal) console.log("  On your phone:  http://" + net.address + ":" + PORT + "/  (same Wi-Fi)");
      }
    }
  }
  console.log("");
});
