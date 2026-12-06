# Reading a Manual Job from a pasted link

Research for ticket #3. Checked on 2026-12-06. Test fetches were made with `curl` from a residential connection in the Netherlands, not from AWS; results from Lambda may be worse (see Risks).

## Question

When the user pastes a link to a posting to create a **Manual Job**, how can the backend get the **Job**'s title, company, location and description? Which sites block this or need login, which expose structured data or public APIs, how does LLM extraction compare with site-specific parsing, does fetching from AWS Lambda get blocked, and is a headless browser needed? Pasting the posting text is the agreed fallback.

## Recommendation

Use a layered extractor that runs in one Lambda with plain HTTP `fetch` (no headless browser):

1. **Refuse known-hostile hosts up front.** For `linkedin.com` and `indeed.*` links, don't fetch at all; show the paste-text box straight away. Both sites' terms forbid automated access ([LinkedIn User Agreement §8.2](https://www.linkedin.com/legal/user-agreement), [Indeed Terms, Site Rules](https://www.indeed.com/legal)), Indeed served a Cloudflare "Security Check" page (HTTP 403) even to a plain request from home, and LinkedIn's guest job API rate-limited (HTTP 429) after two requests. Tip for the UI: LinkedIn postings often have "Apply on company site", which leads to an ATS link the user can paste instead.
2. **Known ATS URL → public JSON API.** Match the URL against Greenhouse, Lever, Ashby, Recruitee, SmartRecruiters (and optionally Workday) and call their unauthenticated public posting API. This is the most reliable layer: clean, documented fields and no HTML parsing.
3. **Otherwise fetch the HTML and read schema.org `JobPosting` JSON-LD.** Google requires `title`, `description`, `hiringOrganization`, `jobLocation` and `datePosted` for its job search feature ([Google JobPosting docs](https://developers.google.com/search/docs/appearance/structured-data/job-posting)). Employers want to appear in Google job search, so most career pages embed it. It was present on jobs-in.nl, Lever, Ashby, Homerun, Personio and Workday pages. This one parser covers most sites, including ones you've never heard of.
4. **No JSON-LD → LLM extraction from page text.** Strip scripts, styles and tags, cut the text to roughly 4,000 tokens, and ask the LLM already in the app for `{title, company, location, description}` as structured JSON output. With a small model this costs well under one cent per Job (see below).
5. **Still nothing usable (empty text, a login wall, a bot check, or a missing required field) → paste fallback.** Keep the URL on the Manual Job and ask the user to paste the posting text, which then goes through step 4.

Always run JSON-LD detection before stripping HTML. A Workday page has **zero** visible text without JavaScript, but its JSON-LD contains the full Job. Layers 2 and 3 cover JS-rendered sites, so a headless browser isn't worth its cost or complexity here.

## Per-site findings

"Tested" means I fetched a real example on 2026-12-06.

| Site | Login / blocking | Structured data | Best method | Evidence |
|---|---|---|---|---|
| **LinkedIn** (`/jobs/view/<id>`) | Terms forbid scraping and bots; robots.txt says automated access is "strictly prohibited" without permission. The public view page returned HTML from home (title, company, description in markup, no JSON-LD); the guest posting API returned **429** after 2 requests. | None (no JSON-LD) | **Paste fallback** (don't fetch) | [User Agreement §8.2](https://www.linkedin.com/legal/user-agreement), [robots.txt](https://www.linkedin.com/robots.txt); tested |
| **Indeed** (`nl.indeed.com`) | **403 Cloudflare "Security Check"** even from a residential IP. Terms forbid "any automated system (bots, scrapers, spiders, AI or Agentic AI)". | Not reachable | **Paste fallback** | [Indeed Terms](https://www.indeed.com/legal); tested |
| **jobs-in.nl** (`/jobs/<id>`) | Open. robots.txt allows `/jobs/` and disallows `/api/`. The listing page renders client-side, but detail pages are server-rendered. | **Full `JobPosting` JSON-LD** (title, org, location, description, `validThrough`). Also links to the original ATS (for example SmartRecruiters). | JSON-LD | [robots.txt](https://jobs-in.nl/robots.txt); tested `jobs-in.nl/jobs/32532` |
| **Greenhouse** (`job-boards.greenhouse.io/<board>/jobs/<id>`) | Open; "Requests may be rate limited"; only application POST needs auth | **No JSON-LD** on the new hosted board (only `og:title` and `og:description`) | **API**: `GET boards-api.greenhouse.io/v1/boards/{board}/jobs/{id}` | [Job Board API](https://developers.greenhouse.io/job-board.html); tested |
| **Lever** (`jobs.lever.co/<co>/<id>`) | Open; API key only for POSTing applications | JSON-LD present | **API**: `GET api.lever.co/v0/postings/{co}/{id}` (EU accounts: `api.eu.lever.co`), returns `descriptionPlain` | [postings-api README](https://github.com/lever/postings-api); tested |
| **Ashby** (`jobs.ashbyhq.com/<board>/<id>`) | Open | JSON-LD present (with salary) | **API**: `GET api.ashbyhq.com/posting-api/job-board/{board}`, then find the job by id (there's no single-job endpoint) | [Ashby Job Postings API](https://developers.ashbyhq.com/docs/public-job-posting-api); tested |
| **Recruitee** (`<co>.recruitee.com/o/<slug>`) | Open. Common in NL: 11 of 80 sampled jobs-in.nl Jobs linked to Recruitee. | **No JSON-LD** (React `data-props`) | **API**: `GET <co>.recruitee.com/api/offers/`, then match on `careers_url` or `slug` (the single-slug path returned 404) | [Careers Site API](https://docs.recruitee.com/reference/intro-to-careers-site-api); tested |
| **SmartRecruiters** (`jobs.smartrecruiters.com/<co>/<id>-slug`) | Docs mention API keys (for internal postings), but public postings worked without a key | No JSON-LD | **API**: `GET api.smartrecruiters.com/v1/companies/{co}/postings/{id}` | [Posting API](https://developers.smartrecruiters.com/docs/posting-api); tested |
| **Workday** (`<t>.wdN.myworkdayjobs.com/<site>/job/...`) | Open, but it's a JS single-page app (no text without JS) | **JSON-LD present** in the 20 KB HTML shell | JSON-LD (an undocumented `/wday/cxs/{t}/{site}/job/...` JSON endpoint also works, but don't rely on it) | Tested (no official public doc) |
| **Homerun** (`<co>.homerun.co/<slug>`) | Open; unknown subdomains redirect to `404.homerun.co` | **Full JSON-LD** (with salary) | JSON-LD | Tested `flitsmeister.homerun.co/backend-developer-2` |
| **Personio** (`<co>.jobs.personio.com/job/<id>`) | Open | JSON-LD present | JSON-LD | Tested |
| **Custom career sites** (`werkenbij*.nl`, etc.) | Varies | Usually JSON-LD, because of Google's job search | JSON-LD, then LLM | — |

A rough count of NL ATS usage comes from sampling 80 jobs-in.nl Jobs: Recruitee and Workday were the most common ATS hosts, followed by SmartRecruiters and Personio. Many employers use their own `werkenbij…` domains. This is a small sample, so treat it as indicative only.

## Extraction approaches compared

| Approach | Quality | Cost | Maintenance | Coverage |
|---|---|---|---|---|
| **Public ATS JSON API** | Best: exact, documented fields | Free | One URL-pattern adapter per ATS (about 20 lines each); these APIs are stable because employers' own career sites depend on them | Only the ATSs you write adapters for |
| **schema.org `JobPosting` JSON-LD** | Very good: standard field names ([schema.org/JobPosting](https://schema.org/JobPosting)); `description` is HTML | Free | One generic parser. Handle `@graph` arrays, arrays of `jobLocation`, and remote Jobs (`jobLocationType: TELECOMMUTE` plus `applicantLocationRequirements`, per Google's docs) | Most career pages, including JS apps like Workday |
| **LLM from stripped page text** | Good for title, company and location; the description may be trimmed or merged with page chrome. The model can make things up, so check that the title appears in the source text. | Measured page text was about 1,200 to 4,300 tokens. At gpt-5-mini prices ($0.25 per 1M input tokens, $2.00 per 1M output tokens) that's about 4k in and 1k out, roughly **$0.003 per Job**, or a few cents a month for a handful of Manual Jobs ([OpenAI pricing](https://developers.openai.com/api/docs/pricing)) | Just a prompt; no per-site code | Any server-rendered page |
| **Site-specific HTML selectors** | Exact until the markup changes | Free | High: breaks silently on redesigns | One site each, so it isn't worth it given the two options above |
| **Headless browser** (Playwright + Chromium on Lambda) | Renders JS pages | Chromium doesn't fit the 250 MB unzipped zip limit comfortably, so you'd need a container image (up to 10 GB) plus more memory and run time per call ([Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)) | High, and it doesn't get past the bot walls on LinkedIn or Indeed | Adds almost nothing on top of JSON-LD and ATS APIs |

## Risks

- **AWS IP reputation (not tested from Lambda).** AWS publishes its IP ranges ([ip-ranges.json](https://docs.aws.amazon.com/vpc/latest/userguide/aws-ip-ranges.html)), and Cloudflare-style bot management lets sites write rules that combine bot score and ASN ([Cloudflare custom rules](https://developers.cloudflare.com/bots/additional-configurations/custom-rules/), [bot scores](https://developers.cloudflare.com/bots/concepts/bot-score/)). So a datacenter request is more likely to be challenged than my home tests were. The ATS APIs are designed to be called by servers, so they are low risk. Plain career pages are usually fine, but some may return a challenge page. Detect that (HTTP 403 or 429, or "captcha" / "Security Check" in the body) and fall back to paste. Don't add proxies to get around it; Indeed's terms explicitly forbid bypassing "security measures".
- **Terms of service.** LinkedIn and Indeed forbid automated access no matter how small the volume. The recommendation avoids fetching them at all. Fetching an employer's public career page once, on the user's request, is low risk and is the same as a browser visit.
- **The Job's text is untrusted input to the LLM.** Posting text that goes into Match Score and Cover Letter prompts could contain prompt-injection text. Keep it in a clearly delimited block and never let it act as instructions.
- **Server-side request forgery (SSRF).** A Lambda that fetches any URL a user pastes should only allow `http(s)`, reject private or link-local addresses (for example `169.254.169.254`), cap the response size (for example 2 MB) and the timeout (for example 8 seconds), and follow only a few redirects.
- **Undocumented endpoints.** Workday `cxs`, Recruitee list matching and unauthenticated SmartRecruiters access aren't promised to anyone. Treat every adapter as best-effort and fall through to the next layer if it fails.
- **Expired Jobs.** ATS APIs return 404 for closed postings, and JSON-LD may carry `validThrough`. Show "this Job may be closed" instead of failing silently.

## Sources

- Google, JobPosting structured data: https://developers.google.com/search/docs/appearance/structured-data/job-posting
- schema.org JobPosting: https://schema.org/JobPosting
- Greenhouse Job Board API: https://developers.greenhouse.io/job-board.html
- Lever Postings API: https://github.com/lever/postings-api
- Ashby Job Postings API: https://developers.ashbyhq.com/docs/public-job-posting-api
- Recruitee Careers Site API: https://docs.recruitee.com/reference/intro-to-careers-site-api
- SmartRecruiters Posting API: https://developers.smartrecruiters.com/docs/posting-api
- LinkedIn User Agreement: https://www.linkedin.com/legal/user-agreement
- LinkedIn robots.txt: https://www.linkedin.com/robots.txt
- Indeed Terms of Service: https://www.indeed.com/legal
- jobs-in.nl robots.txt and sitemap: https://jobs-in.nl/robots.txt, https://jobs-in.nl/sitemap.xml
- AWS IP address ranges: https://docs.aws.amazon.com/vpc/latest/userguide/aws-ip-ranges.html
- Cloudflare bot scores and custom rules: https://developers.cloudflare.com/bots/concepts/bot-score/, https://developers.cloudflare.com/bots/additional-configurations/custom-rules/
- AWS Lambda quotas: https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
- OpenAI API pricing: https://developers.openai.com/api/docs/pricing
