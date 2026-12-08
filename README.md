# job-pilot

A personal, customizable assistant that streamlines my job search: finding relevant jobs, tailoring applications, and generating cover letters with an LLM.

This project has two goals:

1. **Automate my job applications** — make finding and applying to relevant jobs faster.
2. **Learn** — grow beyond frontend: backend, LLM integration, and deploying on AWS.

## Status

The main page runs locally and lists sample **Jobs** from PostgreSQL. The rest of v1 is tracked on the Wayfinder map in GitHub Issues (label `wayfinder:map`).

## Run locally

You need Node.js 22 and Docker. This repo has an `.nvmrc`, so `nvm use` selects it. Vite 7 does not run on Node 21.

```sh
docker compose up -d --wait
npm install
npm run dev
```

Open http://localhost:5173. The page loads **Jobs** from the API at http://127.0.0.1:3001. Vite forwards `/api` to that API, so the browser only talks to one origin. The port is `API_PORT` (not `PORT`) so the page and the API stay pointed at the same place.

`npm test` runs the API tests against PostgreSQL (the container must be up) and the page tests. The API tests use a separate database, `jobpilot_test`, so they don't wipe the Jobs you see in the browser.

Copy `.env.example` to `.env` only if you want a different database URL or API port. The defaults match `docker-compose.yml`.
