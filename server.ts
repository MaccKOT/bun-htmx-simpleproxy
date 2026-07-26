// Bun proxy: JSONPlaceholder -> HTML fragments for htmx

const UPSTREAM = "https://jsonplaceholder.typicode.com";
const PORT = 3000;

// --- JSON to HTML converters ---

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function valueToHtml(val: unknown): string {
  if (val === null || val === undefined) return `<em>null</em>`;
  if (typeof val === "boolean") return `<code>${val}</code>`;
  if (typeof val === "number") return `<code>${val}</code>`;
  if (typeof val === "object" && Array.isArray(val)) return arrayToHtml(val);
  if (typeof val === "object")
    return objectToCard(val as Record<string, unknown>);
  return escapeHtml(String(val));
}

function objectToCard(obj: Record<string, unknown>): string {
  const rows = Object.entries(obj)
    .map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${valueToHtml(v)}</dd>`)
    .join("");
  return `<dl class="card">${rows}</dl>`;
}

function arrayToHtml(arr: unknown[]): string {
  if (arr.length === 0) return `<p class="empty">Empty response.</p>`;

  // array of objects with consistent keys -> table
  if (
    arr.every(
      (item) =>
        typeof item === "object" && item !== null && !Array.isArray(item),
    )
  ) {
    const keys = [...new Set(arr.flatMap((o) => Object.keys(o as object)))];
    const head = keys.map((k) => `<th>${escapeHtml(k)}</th>`).join("");
    const body = arr
      .map((row) => {
        const obj = row as Record<string, unknown>;
        const cells = keys
          .map((k) => `<td>${valueToHtml(obj[k])}</td>`)
          .join("");
        return `<tr>${cells}</tr>`;
      })
      .join("");
    return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  // fallback: list
  const items = arr.map((item) => `<li>${valueToHtml(item)}</li>`).join("");
  return `<ul>${items}</ul>`;
}

function jsonToHtml(data: unknown): string {
  if (Array.isArray(data)) return arrayToHtml(data);
  if (typeof data === "object" && data !== null)
    return objectToCard(data as Record<string, unknown>);
  return `<pre>${escapeHtml(String(data))}</pre>`;
}

// --- Proxy logic ---

async function proxyRequest(
  path: string,
  init: RequestInit,
): Promise<Response> {
  const url = `${UPSTREAM}${path}`;

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init.headers as Record<string, string> | undefined),
      },
      redirect: "follow",
    });
  } catch (err) {
    return new Response(
      `<p class="error">Upstream unreachable: ${escapeHtml(String(err))}</p>`,
      { status: 502, headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }

  const text = await upstream.text();

  // 204 or empty body
  if (!text.trim()) {
    return new Response(
      `<p class="success">${upstream.status} ${upstream.statusText} — empty body.</p>`,
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    // not JSON — return as-is in <pre>
    return new Response(`<pre>${escapeHtml(text)}</pre>`, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const statusBadge = `<p class="status">HTTP ${upstream.status} ${escapeHtml(upstream.statusText)}</p>`;
  const html = statusBadge + jsonToHtml(parsed);

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

// --- Server ---

const server = Bun.serve({
  port: PORT,

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;

    // serve frontend
    if (pathname === "/" || pathname === "/index.html") {
      const file = Bun.file("./public/index.html");
      if (await file.exists()) {
        return new Response(file, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }
      return new Response("index.html not found", { status: 404 });
    }

    // proxy: /api/* -> upstream /*
    if (pathname.startsWith("/api/")) {
      const upstreamPath = pathname.replace(/^\/api/, "") + url.search;
      const method = req.method.toUpperCase();

      const init: RequestInit = { method };

      if (["POST", "PUT", "PATCH"].includes(method)) {
        const body = await req.text();
        if (body) init.body = body;
      }

      return proxyRequest(upstreamPath, init);
    }

    return new Response("Not found", { status: 404 });
  },
});

console.log(`Proxy running at http://localhost:${server.port}`);
