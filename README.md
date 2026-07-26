# JSONPlaceholder HTMX Simple Proxy

A [Bun](https://bun.sh) server that proxies requests to [JSONPlaceholder](https://jsonplaceholder.typicode.com/) and returns ready-made HTML fragments for [HTMX](https://htmx.org/).

## Quick start

```bash
bun run server.ts
```

Open http://localhost:3000

## Project structure

```
├── server.ts          # Bun proxy + JSON → HTML conversion
└── public/
    └── index.html     # Test page (HTMX + Water CSS)
```

## Features

- GET: posts, comments, albums, photos, todos, users (including nested resources)
- POST / PUT / PATCH / DELETE
- JSON responses rendered automatically as tables or definition cards
- Graceful handling of empty responses, non-JSON payloads and upstream failures

## Stack

- [Bun](https://bun.sh) — runtime & HTTP server
- [HTMX 2.x](https://htmx.org/) — declarative AJAX
- [Water CSS](https://watercss.kognise.dev/) — classless styling
