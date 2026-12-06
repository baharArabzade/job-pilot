# Can public hiring-platform APIs be a Job Source?

Research for [issue #16](https://github.com/baharArabzade/job-pilot/issues/16). Sources accessed and endpoints probed 2026-12-06.

## Question

Which hiring platforms (applicant tracking systems, "ATS") do Dutch tech companies use: Greenhouse, Lever, Ashby, Recruitee, Homerun, Workable, Personio, SmartRecruiters, Teamtailor, Workday? For each: is there a public, unauthenticated job-board API, what does it return (title, location, description, department, posted date, remote flag), what are the rate limits, and do the terms allow this use? How do we decide which companies to follow and find each company's board slug? Should this be a v1 **Job Source**, and how?

Constraints from the project: single user, **Jobs** fetched only when the user presses refresh, total AWS + LLM budget under EUR 10/month.

## Recommendation

**Yes, make "company career boards" a v1 Job Source.** It is the cleanest source we have found: free, no login, no scraping, structured JSON with full descriptions, and the endpoints are the ones the vendors document for publishing jobs publicly.

How:

1. **A curated company list** stored in the app (a small table or a config file): `{company, platform, slug}`. Start with the ~20 verified NL companies below; the user adds more over time.
2. **One small adapter per platform** that turns the platform's response into our **Job** shape (title, company, location(s), remote flag, department, posted date, description, link, source). Build in this order, by NL coverage and ease: **Greenhouse, Ashby, Lever (global + EU), Recruitee, SmartRecruiters, Teamtailor (RSS), Personio (XML)**. Workable and Workday go to v2 (see table).
3. **On refresh**, fetch every followed board sequentially or with low concurrency (~20-40 HTTP GETs), then apply **Filters** before the LLM sees anything. This matters: many boards are global (Adyen: 247 jobs, only 70 in Amsterdam; Elastic: 366 jobs), so a cheap location / **Target Role** / language Filter on title + location should drop most Jobs before **Match Score** spends LLM tokens.
4. **Deduplicate** with `(platform, slug, job id)`; the same Job may also arrive via LinkedIn or jobs-in.nl, so a second, fuzzy key `(normalized company, normalized title)` is useful.

Cost: effectively EUR 0. One refresh is a few dozen small GETs from a Lambda (Adyen's full board with descriptions is ~2.4 MB, the largest seen); no paid service involved.

What this does **not** replace: it only covers companies we already know about. LinkedIn / jobs-in.nl remain the discovery channel; ATS boards are the reliable, rich channel for the shortlist of companies the user actually cares about. A nice product loop: when a Job from LinkedIn or a **Manual Job** link points at `boards.greenhouse.io/x`, `jobs.ashbyhq.com/x`, `x.recruitee.com`, etc., offer "follow this company".

## Platforms compared

Legend: **Public** = can be read with no key. **Remote** = structured remote/hybrid flag. All endpoints below were called with plain `curl` from a home IP on 2026-12-06 and returned data.

| Platform | Public read endpoint | Public? / documented? | Returns | Rate limit | v1? |
|---|---|---|---|---|---|
| **Greenhouse** | `GET https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true` | Yes. Only the application POST needs auth ([docs](https://developers.greenhouse.io/job-board.html#authentication)) | title, `location.name` (free text), `updated_at`, `first_published`, `absolute_url`; with `content=true` also description HTML, departments, offices ([docs](https://developers.greenhouse.io/job-board.html#list-jobs)). **No remote flag**, no pagination (all jobs in one response) | Unpublished: "Requests may be rate limited for security and traffic reasons" ([docs](https://developers.greenhouse.io/job-board.html#authentication)) | **Yes** |
| **Lever** | `GET https://api.lever.co/v0/postings/{slug}?mode=json` and EU instance `https://api.eu.lever.co/v0/postings/{slug}?mode=json` | Yes, read is keyless; API key only for application POST ([README](https://github.com/lever/postings-api#apply-to-a-job-posting)) | `text` (title), `categories.{location, allLocations, team, department, commitment}`, `country` (ISO code), `workplaceType` (`on-site`/`remote`/`hybrid`), `descriptionPlain`, `lists`, `createdAt`, `hostedUrl`; `skip`/`limit`/filter params ([README](https://github.com/lever/postings-api#get-a-list-of-job-postings)) | Only the application POST is documented (2 req/s) ([README](https://github.com/lever/postings-api#post-application-rate-limit)) | **Yes** (call both instances) |
| **Ashby** | `GET https://api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true` | Yes, documented as public posting API ([docs](https://developers.ashbyhq.com/docs/public-job-posting-api)) | title, location, secondaryLocations with country, department, team, `isRemote`, `workplaceType` (OnSite/Remote/Hybrid), `descriptionPlain`/`Html`, `publishedAt`, `employmentType`, `jobUrl`, optional salary ([docs](https://developers.ashbyhq.com/docs/public-job-posting-api)). Richest of all | Not documented | **Yes** |
| **Recruitee** | `GET https://{slug}.recruitee.com/api/offers/` | Yes, "Careers Site API" meant to "display a list of job offers" ([intro](https://docs.recruitee.com/reference/intro-to-careers-site-api), [offers](https://docs.recruitee.com/reference/offers)) | title, department, location, city, `country_code`, `remote`, `hybrid`, description, requirements, `published_at`, `careers_url` ([offers](https://docs.recruitee.com/reference/offers)); verified on Fastned | Not documented | **Yes** (Dutch company, strong NL scale-up share) |
| **SmartRecruiters** | `GET https://api.smartrecruiters.com/v1/companies/{slug}/postings` (+ `/{id}` for description) | Yes for public postings; OAuth only needed for internal postings ([Posting API](https://developers.smartrecruiters.com/docs/posting-api), [list postings ref](https://developers.smartrecruiters.com/reference/v1listpostings.md)) | name, company, structured location with `remote`/`hybrid`, `releasedDate`, department; paginated (100 per page, `totalFound`). List has no description; fetch per posting | "Most endpoints ... up to 10 requests per second", 8 concurrent ([rate limiting](https://developers.smartrecruiters.com/docs/rate-limiting.md)) | **Yes**, but note **unknown slugs return 200 with `totalFound: 0`**, not 404 |
| **Teamtailor** | `GET https://{slug}.teamtailor.com/jobs.rss` (also `{custom-careers-domain}/jobs.rss`) | Yes, RSS is a documented feature; "all of the data is publicly available" ([support](https://support.teamtailor.com/en/articles/11171756-rss-feed-how-to-guide)). The REST API needs a company key | title, description, pubDate, link, remote status, global ID, locations, department, role, division ([support](https://support.teamtailor.com/en/articles/11171756-rss-feed-how-to-guide)); 100 per page, `offset`/`per_page` | Not documented | **Yes** (XML parsing) |
| **Personio** | `GET https://{slug}.jobs.personio.de/xml` | Yes, documented XML feed ([docs](https://developer.personio.de/docs/retrieving-open-job-positions)) | id, office, department, name (title), description blocks (HTML), employmentType, seniority, schedule, yearsOfExperience, createdAt ([docs](https://developer.personio.de/docs/retrieving-open-job-positions)). **No remote flag**, office is free text | Not documented | **Yes** (few NL tech companies; low priority) |
| **Workable** | `GET https://apply.workable.com/api/v1/widget/accounts/{slug}?details=true` | Keyless, but **undocumented**: it's what the official embed widget calls ([widget help](https://help.workable.com/hc/en-us/articles/115012801727-How-to-embed-jobs-on-your-website-job-widget)); the documented API needs a customer token | (observed) title, city/country, `telecommuting`, `published_on`, `application_url`, description with `details=true` | Unknown | v2. None of the NL companies tried had live jobs on Workable |
| **Homerun** | None public. API needs a customer Bearer key, 60 req/min ([API docs](https://developers.homerun.co/)); XML feed link is generated inside the customer's account for job boards ([help](https://help.homerun.co/en/articles/5013627-how-to-generate-an-xml-feed)) | No | – | 60/min (keyed API) | **No** (scrape the career page or rely on LinkedIn/jobs-in.nl) |
| **Workday** | `POST https://{tenant}.wd3.myworkdayjobs.com/wday/cxs/{tenant}/{site}/jobs` (body: `{"limit","offset","searchText"}`) | Keyless but **undocumented internal endpoint** of Workday's career site; no public docs found | (observed) title, `locationsText`, `postedOn` as relative text ("Posted 13 Days Ago"), `externalPath`; description needs a second call | Unknown | v2 at most; only relevant for corporates (Philips etc.) |

### Terms of use

- None of the vendors publishes terms that govern a **third party reading** a customer's public job board. The docs frame these APIs as "for your organization" to build a careers page ([Greenhouse](https://developers.greenhouse.io/job-board.html), [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api), [Recruitee](https://docs.recruitee.com/reference/intro-to-careers-site-api), [SmartRecruiters](https://developers.smartrecruiters.com/docs/posting-api)).
- Greenhouse's [Master Subscription Agreement](https://www.greenhouse.com/master-subscription-agreement) binds its **customers**, not anonymous readers; it bars interfering with the service's performance, which a single user fetching ~1 request per company per refresh does not do.
- Teamtailor states outright that the RSS feed's data "is publicly available" and is meant to be shared with other systems ([support](https://support.teamtailor.com/en/articles/11171756-rss-feed-how-to-guide)). Personio and Homerun feeds exist so job boards can ingest them ([Personio](https://developer.personio.de/docs/retrieving-open-job-positions), [Homerun](https://help.homerun.co/en/articles/5013627-how-to-generate-an-xml-feed)).
- Assessment (inference, not legal advice): personal, low-volume reading of data the employer deliberately publishes, with a link back to the original posting, is far lower risk than the LinkedIn/Indeed Apify route in the [job-sources research](https://github.com/baharArabzade/job-pilot/blob/research/job-sources/docs/research/job-sources.md). Don't republish Jobs publicly, and keep request volume polite (sequential, one fetch per board per refresh, a descriptive `User-Agent`).

## Example NL companies

All verified on 2026-12-06 by calling the public endpoint; "Jobs" is the count returned.

| Company | Platform | Slug / endpoint | Jobs | Notes |
|---|---|---|---|---|
| Adyen | Greenhouse | `adyen` | 247 | Global; 70 in Amsterdam |
| bol | Greenhouse | `bolcom` | 47 | Board name "bol.com NL"; links to banen.bol.com |
| Catawiki | Greenhouse | `catawiki` | 28 | NL + EU-remote locations |
| Elastic | Greenhouse | `elastic` | 366 | Amsterdam-founded, global board |
| Miro | Greenhouse | `realtimeboardglobal` | 13 | Links to miro.com/careers. An Ashby board `miro` with 13 Jobs also exists (possible migration) |
| GitLab | Greenhouse | `gitlab` | 231 | Remote-first, hires in NL |
| Databricks | Greenhouse | `databricks` | 845 | Amsterdam office; very large global board |
| Mollie | Ashby | `mollie` | 44 | 18 in Amsterdam |
| Bitvavo | Ashby | `bitvavo` | 13 | Location mostly "Headquarters" (Amsterdam) |
| Bynder | Ashby | `bynder` | 23 | Amsterdam |
| Polarsteps | Ashby | `polarsteps` | 6 | Amsterdam |
| Mendix | Lever (global) | `mendix` | 37 | Rotterdam-founded |
| TomTom | Lever (**EU**) | `tomtom` on `api.eu.lever.co` | 20 | Only found on the EU instance |
| bunq | Recruitee | `bunq` | 16 | |
| Channable | Recruitee | `channable` | 9 | Utrecht |
| Fastned | Recruitee | `fastned` | 38 | Amsterdam |
| Vandebron | Recruitee | `vandebron` | 13 | |
| Coolblue | SmartRecruiters | `coolblue` | 386 | Mostly Dutch-language store/warehouse Jobs; language Filter essential |
| Sendcloud | Teamtailor | `sendcloud` (custom domain jobs.sendcloud.com) | 37 | |
| Leaseweb | Teamtailor | `leaseweb` | 20 | Global divisions |
| Lightyear | Teamtailor | `lightyear` (careers.lightyear.com) | 3 | |
| Ohpen | Personio | `ohpen` | 15 | Engineering partly in Slovakia |
| Lepaya | Personio | `lepaya` | 3 | |
| Philips | Workday | tenant `philips`, site `jobs-and-careers` | 167 for "software" | Undocumented endpoint |

Not found on any public board (probably own careers sites or another ATS): Booking.com, Picnic (only 1-2 stray Jobs on SmartRecruiters/Teamtailor), WeTransfer, Tiqets, Backbase (all four have empty Workable accounts), Framer, Studocu, Otrium, Just Eat Takeaway, Exact, Yoast. These stay reachable via LinkedIn/jobs-in.nl or as **Manual Jobs**.

Rough NL picture from this sample: Greenhouse and Ashby dominate scale-ups and international tech; Recruitee (Dutch vendor) is common among Dutch scale-ups; Teamtailor and Personio appear among smaller EU companies; corporates use Workday or in-house sites. This is a sample of ~45 companies, not a market survey.

## Discovery approach

How to build and grow the company list:

1. **Seed list by hand** from the table above plus companies the user already knows.
2. **Find the slug from the careers page.** Click "Apply" or a job link and read the URL:
   - `boards.greenhouse.io/{slug}`, `job-boards.greenhouse.io/{slug}`, or `?gh_jid=` on a company domain (then try the company name as slug)
   - `jobs.lever.co/{slug}` or `jobs.eu.lever.co/{slug}`
   - `jobs.ashbyhq.com/{slug}` (documented as the board name: [Ashby docs](https://developers.ashbyhq.com/docs/public-job-posting-api))
   - `{slug}.recruitee.com`, `{slug}.teamtailor.com`, `{slug}.jobs.personio.de`, `jobs.smartrecruiters.com/{slug}`, `apply.workable.com/{slug}`
   - Custom domains (e.g. jobs.sendcloud.com) can be identified by assets from `teamtailor-cdn.com` etc. in the page source.
3. **"Probe" helper (nice-to-have):** given a company name, try the obvious slug variants against every platform and show which return non-empty Jobs. This is exactly how the table above was built. Check job counts, not HTTP status: SmartRecruiters and Workable return 200 for unknown or empty accounts.
4. **Grow from other Job Sources:** when a LinkedIn / jobs-in.nl / Manual Job's apply link points at a known ATS domain, extract `{platform, slug}` and suggest following that company. jobs-in.nl itself aggregates such career pages, so its digests are a good feed of candidate companies.

There is no public directory mapping companies to slugs; discovery is per company.

## Risks

- **Coverage gap:** only companies on the list are seen. Mitigated by keeping LinkedIn/jobs-in.nl for discovery and the "follow this company" loop.
- **Noise:** big global boards (Databricks 845, Coolblue 386) bring many irrelevant Jobs. Filters must run before the LLM, or the LLM cost of Match Scores grows with list size.
- **Inconsistent fields:** Greenhouse and Personio have no remote flag and free-text locations; Workday gives relative dates. The **Job** model needs nullable `remote`/`postedAt` and a raw location string.
- **Language:** none of these APIs reliably tells us the posting language. Dutch-language Jobs (common on Recruitee, SmartRecruiters, Personio) need a cheap language check (heuristic or tiny LLM call) as a Filter.
- **Board migrations / silent breakage:** companies switch ATS (Miro appears on both Greenhouse and Ashby). A board returning 0 Jobs for weeks should be flagged in the UI, not fail silently.
- **Undocumented endpoints (Workable, Workday)** can change without notice; that's why they're v2.
- **Rate limits** are mostly unpublished; at ~1 request per company per manual refresh this is not a practical concern. Use sequential fetching and a timeout per board.
- **Terms:** no explicit permission for third-party reading (see above). Low risk for personal, non-republished use.

## Open questions (candidates for new tickets)

- **Shape of the Job model across Job Sources:** which fields are required vs. nullable (remote, department, posted date, salary), and the dedup key across ATS boards, LinkedIn and jobs-in.nl.
- **Language Filter:** how to detect Dutch-language Jobs cheaply (heuristic vs. LLM) before Match Score.
- **Where the company list lives and how the user edits it** (DB table + UI vs. config file), and whether to build the "probe slug" helper and the "follow this company" suggestion in v1.
- **Target company list:** which NL companies the user actually wants to follow (needs the user's input).

## Sources

- Greenhouse Job Board API: https://developers.greenhouse.io/job-board.html
- Greenhouse API overview: https://support.greenhouse.io/hc/en-us/articles/10568627186203-Greenhouse-API-overview
- Greenhouse Master Subscription Agreement: https://www.greenhouse.com/master-subscription-agreement
- Lever Postings API README: https://github.com/lever/postings-api
- Ashby Job Postings API: https://developers.ashbyhq.com/docs/public-job-posting-api
- Recruitee Careers Site API intro: https://docs.recruitee.com/reference/intro-to-careers-site-api
- Recruitee offers endpoint: https://docs.recruitee.com/reference/offers
- SmartRecruiters Posting API: https://developers.smartrecruiters.com/docs/posting-api
- SmartRecruiters list postings reference: https://developers.smartrecruiters.com/reference/v1listpostings.md
- SmartRecruiters rate limiting: https://developers.smartrecruiters.com/docs/rate-limiting.md
- Teamtailor RSS feed guide: https://support.teamtailor.com/en/articles/11171756-rss-feed-how-to-guide
- Personio open positions XML feed: https://developer.personio.de/docs/retrieving-open-job-positions
- Workable job widget: https://help.workable.com/hc/en-us/articles/115012801727-How-to-embed-jobs-on-your-website-job-widget
- Homerun Public API: https://developers.homerun.co/
- Homerun XML feed: https://help.homerun.co/en/articles/5013627-how-to-generate-an-xml-feed
- Earlier research on LinkedIn / Indeed / jobs-in.nl: https://github.com/baharArabzade/job-pilot/blob/research/job-sources/docs/research/job-sources.md
- Own probes: `curl` against each endpoint listed in the tables above, 2026-12-06.
