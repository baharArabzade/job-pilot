# How can we get Jobs from LinkedIn, Indeed and jobs-in.nl within budget?

Research for [issue #2](https://github.com/baharArabzade/job-pilot/issues/2). Sources accessed 2026-12-06.

## Question

For each **Job Source** (LinkedIn, Indeed, [jobs-in.nl](https://jobs-in.nl/jobs)): which ways exist to get **Jobs** into the app (scraping from AWS, scraping from the user's laptop, official/unofficial APIs, RSS, reading job-alert emails, paid scraping services such as Apify)? For each: ToS/legal risk, account-ban risk, reliability, whether AWS IPs get blocked, cost against the EUR 10/month budget, and which fields we get (title, company, location, description, link, seniority). Recommend one method per source for v1.

Constraints from the project: single user, Jobs fetched only when the user presses refresh, total AWS + LLM budget under EUR 10/month.

## Summary / recommendation per source

| Job Source | v1 method | Why | Est. cost / month |
|---|---|---|---|
| **LinkedIn** | **Apify actor** (no login, e.g. `curious_coder/linkedin-jobs-scraper`), run on refresh with a hard result cap | No official job-search API exists for job seekers; direct scraping is blocked even from a home IP; Apify returns full fields incl. description and seniority without touching the user's LinkedIn account | $0 (inside Apify Free plan's $5 credit) |
| **Indeed** | **Apify actor** (e.g. `valig/indeed-jobs-scraper`), same pattern | No public job-search API and RSS is gone; Indeed is behind a bot challenge; the Apify actor is very cheap per result | ~$0 (fractions of a cent per refresh) |
| **jobs-in.nl** | **Email digest** (saved search on jobs-in.nl) read via **Gmail API in Personal mode** | Its Terms forbid scraping, but it offers per-search email digests as a first-class feature; reading your own email is fully allowed | $0 |

**Fallback for LinkedIn and Indeed:** both offer job-alert emails (daily or weekly). The same Gmail ingestion built for jobs-in.nl can parse them, so if Apify actors break or the ToS risk becomes unacceptable we switch with little new code. The trade-off is fewer fields (very likely no description), which hurts **Filters** and **Match Score**.

**Total estimated cost for Job ingestion: ~EUR 0/month**, provided refreshes stay within about 2,000 LinkedIn results/month (see Risks). Apify's Free plan blocks usage when the $5 credit is spent instead of billing, so it can't overspend ([Apify pricing FAQ](https://apify.com/pricing)).

The honest catch: the Apify route for LinkedIn and Indeed **violates both sites' terms**. LinkedIn's terms even cover scraping "through third parties" such as data aggregators. Account-ban risk is near zero because no LinkedIn or Indeed login is used, but the contractual risk remains. The email route is the compliant alternative. Which one to accept is a product decision for the user (see Open questions).

## Options compared

Legend: ToS = does the source's terms allow it; Ban = risk to the user's own account; AWS = whether requests from AWS IPs would work.

### LinkedIn

| Method | ToS | Ban | Reliability | AWS | Cost | Fields |
|---|---|---|---|---|---|---|
| Official API | Not available. Job Posting API is for ATS/partners to *post* Jobs, and new partnerships are closed ([MS Learn](https://learn.microsoft.com/en-us/linkedin/talent/job-postings/api/overview), [Talent APIs](https://learn.microsoft.com/en-us/linkedin/talent/)) | – | – | – | – | – |
| Scrape from AWS (own code, logged out) | Prohibited ([User Agreement §8.2](https://www.linkedin.com/legal/user-agreement), [robots.txt](https://www.linkedin.com/robots.txt)) | None if logged out | Poor: the guest jobs endpoint answered **HTTP 429** on the first request, even from a home IP (own probe) | Expect worse than home IP (inference) | Lambda ~free | Full (title, company, location, description, link, seniority) |
| Scrape from laptop (Playwright, logged in) | Prohibited, also bans "copying cookies" and bypassing access controls ([§8.2](https://www.linkedin.com/legal/user-agreement)) | **High**: it's the user's real account | Fragile; laptop must be on and push results to AWS | n/a | Free | Full |
| Unofficial guest endpoint `jobs-guest/jobs/api/seeMoreJobPostings` | Prohibited (same clause) | None | Rate-limited (429 observed) | Likely blocked | Free | Search cards; description needs a second request |
| **Apify actor (no login)** | Prohibited, and §8.2 explicitly covers use "through third parties (such as … data aggregators)" ([User Agreement](https://www.linkedin.com/legal/user-agreement)) | None (no LinkedIn login; actors advertise "No login or cookies needed", [Apify Store](https://apify.com/curious_coder/linkedin-jobs-scraper)) | Good while the community actor is maintained; Apify handles proxies | n/a (runs on Apify) | Free plan: up to 2,500 results/month for $0 using the $5 credit; $1/1,000 on paid plans ([actor pricing](https://apify.com/curious_coder/linkedin-jobs-scraper/pricing)). Cheaper alternative: `valig/linkedin-jobs-scraper` at $0.4/1K ([Apify Store](https://apify.com/valig/linkedin-jobs-scraper)) | Full, incl. `seniorityLevel`, `employmentType` ([actor README](https://apify.com/curious_coder/linkedin-jobs-scraper)) |
| Job-alert emails | Allowed (user's own inbox) | None | High; up to 20 alerts, daily or weekly ([LinkedIn Help](https://www.linkedin.com/help/linkedin/answer/a511279)) | n/a | $0 (see email ingestion below) | Title, company, location, link (expected; **description not in emails**, to be verified on a sample) |

### Indeed

| Method | ToS | Ban | Reliability | AWS | Cost | Fields |
|---|---|---|---|---|---|---|
| Official API | None for job seekers. Partner docs only cover ATS/employer APIs such as the Job Sync API for *posting* Jobs ([Job Sync API](https://docs.indeed.com/job-sync-api/), [docs sitemap](https://docs.indeed.com/sitemap.xml)) | – | – | – | – | – |
| RSS (`/rss?q=…`) | robots.txt disallows `/*?rss` ([robots.txt](https://nl.indeed.com/robots.txt)) | – | **Dead**: `nl.indeed.com/rss?q=frontend&l=Amsterdam` returns HTTP 404 (own probe) | – | – | – |
| Scrape from AWS / laptop | Prohibited: no "bots, scrapers, spiders, AI or Agentic AI" without written permission; robots.txt also disallows `/viewjob` ([Indeed ToS](https://www.indeed.com/legal), [robots.txt](https://nl.indeed.com/robots.txt)) | Low if logged out | Poor: search page returned **HTTP 403 with a captcha/challenge page**, even from a home IP (own probe) | Expect blocked (inference) | Free | Full |
| **Apify actor (no login)** | Prohibited (same clause) | None | Good while maintained | n/a | Free plan: up to 50,000 results/month within the $5 credit; $0.07–0.09/1,000 on paid plans ([actor pricing](https://apify.com/valig/indeed-jobs-scraper/pricing)) | Full: title, company, location, salary, description ([actor page](https://apify.com/valig/indeed-jobs-scraper)) |
| Job-alert emails | Allowed | None | High; daily or weekly, skipped if no new Jobs ([Indeed Help](https://www.indeed.com/help/job-seekers/articles/204488890-starting-stopping-and-managing-job-alerts)) | n/a | $0 | Title, company, location, link (expected; to be verified on a sample) |

### jobs-in.nl

What the site is: a 2026 beta by Good Vibes Development that aggregates "40+ company career pages" daily, claims 60,000+ Jobs, and sends digests per saved search by email or Telegram ([FAQ](https://jobs-in.nl/faq), [homepage JSON-LD](https://jobs-in.nl/jobs)). It collects listings itself with Apify and Anthropic ([Privacy](https://jobs-in.nl/privacy)).

Technical shape:
- **No RSS/Atom feed and no public API** linked from the page; `/api/` is disallowed in [robots.txt](https://jobs-in.nl/robots.txt). Everything else is `Allow: /` and a [sitemap](https://jobs-in.nl/sitemap.xml) lists ~60k `/jobs/{id}` URLs.
- `/jobs` is a Next.js page that renders "Loading jobs…" and fetches the list client-side, so plain HTML has no Jobs (own probe).
- Each `/jobs/{id}` detail page is server-rendered with a schema.org `JobPosting` JSON-LD block: `title`, `description` (HTML), `datePosted`, `validThrough`, `hiringOrganization.name`, `jobLocation.address`, `inLanguage` (e.g. "English"). Seniority is not in JSON-LD but appears in the page text (e.g. "5-10 years experience") (own probe of [jobs/31245](https://jobs-in.nl/jobs/31245)).

| Method | ToS | Ban | Reliability | AWS | Cost | Fields |
|---|---|---|---|---|---|---|
| Scrape detail pages / sitemap | **Prohibited**: "Don't scrape, mirror, or republish our data … not to build a competing service or a data set", though use "for your own job search" is welcome ([Terms](https://jobs-in.nl/terms)). robots.txt itself allows it | Account suspension possible | Easy: JSON-LD is clean | Not tested from AWS | Free | Title, company, location, description, link, language, dates |
| Internal `/api/` | Prohibited by robots.txt and Terms | Same | Undocumented, can change anytime | – | Free | Unknown |
| **Email digest** (saved search) | Allowed: it's the product's own delivery channel ([FAQ](https://jobs-in.nl/faq)) | None | Depends on a small free beta with "no uptime commitment" ([Terms](https://jobs-in.nl/terms)) | n/a | $0 | Unknown until we see a sample; at least title + link expected |
| Ask permission (info@jobs-in.nl) | Would make detail-page fetching allowed | None | – | – | Free | Full JSON-LD |

### Email ingestion (shared by all three Sources)

| Option | Cost | Notes |
|---|---|---|
| **Gmail API, OAuth client in Personal mode** | $0. Standard Tier is free with a 5,000 requests/day/project limit from 2027-04-01 ([Gmail quotas](https://developers.google.com/workspace/gmail/api/guides/quotas)) | Personal mode apps "do not require OAuth app verification, are not subject to the OAuth user cap or 7-day test user token expiration" ([Google Cloud Help](https://support.google.com/cloud/answer/15549945)). Avoid "Testing" status: refresh tokens there expire after 7 days ([Google OAuth2](https://developers.google.com/identity/protocols/oauth2)). Requires the user to use Gmail |
| Gmail IMAP + app password | $0 | Works, but Google says app passwords "aren't recommended" and they need 2-Step Verification ([Google Help](https://support.google.com/accounts/answer/185833)) |
| Amazon SES inbound (receipt rules, MX → `inbound-smtp.<region>.amazonaws.com`) + S3 | Cents for our volume (SES Essentials plan $0.16/1,000 emails, [SES pricing](https://aws.amazon.com/ses/pricing/)), **plus a domain** and a Route 53 hosted zone at $0.50/month ([Route 53 pricing](https://aws.amazon.com/route53/pricing/)) | Good AWS learning; works with any mail provider via forwarding ([SES receiving](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-mx-record.html), [concepts](https://docs.aws.amazon.com/ses/latest/dg/receiving-email-concepts.html)). **Do not use Mail Manager's Open Ingress Endpoint: $50/month** ([SES pricing](https://aws.amazon.com/ses/pricing/)) |

Email fits the refresh-only model: alerts land in the inbox on the Source's schedule, and the refresh button just reads the unread ones.

## Risks

- **ToS breach via Apify (LinkedIn, Indeed).** Both terms prohibit it, and LinkedIn's explicitly includes third-party aggregators ([LinkedIn §8.2](https://www.linkedin.com/legal/user-agreement), [Indeed ToS](https://www.indeed.com/legal)). This is contractual risk, not account risk, because no login is used. How likely enforcement is against one person's low-volume use is a judgment call; we found no primary source on it.
- **Actor breakage.** Community actors depend on one maintainer and break when the sites change. Mitigation: keep the email fallback and wrap Apify behind one `JobSource` adapter so swapping actors is cheap.
- **Budget leak via Apify.** At ~$2/1,000 effective on the Free plan, 2,500 LinkedIn results uses the whole $5 credit, and the credit is shared with Indeed. Cap results per refresh (e.g. 50 per Source) and dedupe before fetching more. The Free plan blocks rather than bills, so the risk is "no more Jobs this month", not a surprise invoice ([Apify pricing](https://apify.com/pricing)).
- **Refresh latency.** An Apify run takes time to start and finish, so the refresh button probably needs to be async (start run, poll or webhook). Not measured.
- **Missing descriptions in alert emails.** If we fall back to email for LinkedIn/Indeed, Match Score has less to work with. Fetching each job page to enrich it brings back the scraping question.
- **jobs-in.nl is a young, free beta** with no uptime promise ([Terms](https://jobs-in.nl/terms)), so it could disappear or change its digest format.
- **Direct scraping is blocked even from a home IP** (Indeed 403 challenge, LinkedIn 429) in single plain-HTTP probes. That makes AWS-hosted DIY scraping unrealistic without paid residential proxies, which would blow the budget.
- **SES Mail Manager trap.** Picking the newer Mail Manager ingress instead of classic receipt rules costs $50/month.

## Open questions (candidate tickets)

1. Does the user accept the ToS risk of Apify for LinkedIn and Indeed, or prefer the compliant email route with fewer fields?
2. Is the user's inbox Gmail? That decides Gmail API (Personal mode) vs SES inbound plus a domain.
3. What fields do LinkedIn, Indeed and jobs-in.nl alert/digest emails actually contain? Needs sample emails before designing the parsers.
4. Should we email jobs-in.nl to ask permission to read detail pages (JSON-LD)?
5. New Job Source idea: jobs-in.nl itself pulls from company career pages, many on ATSs with public job-board APIs (e.g. Ashby, as seen in a logo URL). Querying those directly could be fully allowed and free.
6. Which Apify actor, how many results per refresh, and how does the async refresh UX work?
7. How do we dedupe the same Job across Sources (LinkedIn and Indeed often carry the same posting)?

## Sources

- LinkedIn User Agreement (effective 2025-11-03), §8.2: https://www.linkedin.com/legal/user-agreement
- LinkedIn robots.txt: https://www.linkedin.com/robots.txt
- LinkedIn Job Posting API overview: https://learn.microsoft.com/en-us/linkedin/talent/job-postings/api/overview
- LinkedIn Talent Solutions APIs: https://learn.microsoft.com/en-us/linkedin/talent/
- LinkedIn Help, job alerts: https://www.linkedin.com/help/linkedin/answer/a511279
- Indeed Terms of Service (last updated 2026-09-29): https://www.indeed.com/legal
- Indeed robots.txt: https://nl.indeed.com/robots.txt
- Indeed Job Sync API: https://docs.indeed.com/job-sync-api/
- Indeed partner docs sitemap: https://docs.indeed.com/sitemap.xml
- Indeed Help, job alerts: https://www.indeed.com/help/job-seekers/articles/204488890-starting-stopping-and-managing-job-alerts
- jobs-in.nl robots.txt: https://jobs-in.nl/robots.txt
- jobs-in.nl sitemap: https://jobs-in.nl/sitemap.xml
- jobs-in.nl Terms (last updated 2026-07-28): https://jobs-in.nl/terms
- jobs-in.nl FAQ: https://jobs-in.nl/faq
- jobs-in.nl Privacy: https://jobs-in.nl/privacy
- jobs-in.nl sample detail page: https://jobs-in.nl/jobs/31245
- Apify pricing: https://apify.com/pricing
- Apify LinkedIn Jobs Scraper (curious_coder): https://apify.com/curious_coder/linkedin-jobs-scraper and /pricing
- Apify Indeed Jobs Scraper (valig): https://apify.com/valig/indeed-jobs-scraper and /pricing
- Amazon SES pricing: https://aws.amazon.com/ses/pricing/
- Amazon SES receiving, MX record: https://docs.aws.amazon.com/ses/latest/dg/receiving-email-mx-record.html
- Amazon SES receiving concepts: https://docs.aws.amazon.com/ses/latest/dg/receiving-email-concepts.html
- Amazon Route 53 pricing: https://aws.amazon.com/route53/pricing/
- Google OAuth 2.0 (refresh token expiration): https://developers.google.com/identity/protocols/oauth2
- Google Cloud Help, OAuth user types incl. Personal mode: https://support.google.com/cloud/answer/15549945
- Gmail API quotas and tiers: https://developers.google.com/workspace/gmail/api/guides/quotas
- Google app passwords: https://support.google.com/accounts/answer/185833

"Own probe" = a single plain-HTTP request (curl, browser user agent) from the user's home connection on 2026-12-06.
