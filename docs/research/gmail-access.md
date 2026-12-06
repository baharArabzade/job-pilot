# Do Gmail API tokens expire after 7 days for a single-user app?

Research for [#19](https://github.com/baharArabzade/job-pilot/issues/19). Researched 6 Dec 2026 against live Google and AWS pages.

## Question

The app reads job-alert emails from LinkedIn, Indeed and jobs-in.nl in the owner's personal @gmail.com inbox (no Google Workspace) and turns them into **Jobs**. Two earlier research docs disagree:

- [job-sources.md](https://github.com/baharArabzade/job-pilot/blob/research/job-sources/docs/research/job-sources.md) says an OAuth client in **Personal mode** needs no app verification and has no 7-day refresh-token expiry.
- [local-dev.md](https://github.com/baharArabzade/job-pilot/blob/research/local-dev/docs/research/local-dev.md) says refresh tokens expire after 7 days when the consent screen is External + "Testing" with Gmail scopes, and that this affects production too.

Which is right in December 2026, and what is the simplest durable way for a Lambda backend to read those emails on a budget under EUR 10/month?

## Answer

**Both statements are true, but they describe different setups. job-sources.md recommends the right one.** The 7-day expiry only applies to the External + Testing setup, and Google now offers a third user type, **Personal**, that avoids it.

Google's OAuth setup has a **user type** and, for External apps only, a **publishing status**:

| User type | Who can authorize | Publishing status | Verification | 7-day token expiry | Available to a personal @gmail.com |
|---|---|---|---|---|---|
| **Personal** | Only the Google Account that created the app | Not applicable | Not required, no "unverified app" screen | **No** | Yes |
| External, Testing | Up to 100 listed test users | Testing | Not required, warning screen shown | **Yes**, for any scope beyond name/email/profile | Yes |
| External, In production (unverified) | Any Google Account | In production | Expected for restricted scopes; until then "unverified app" screen and 100-user cap | No | Yes |
| Internal | Members of the Google Cloud Organization | Not applicable | Not required | No | **No**, needs a Workspace / Cloud Identity organization |

Sources for each claim:

- **Personal mode exists and is exempt.** "Projects configured with a user type of Personal limit authorization requests exclusively to the single Google Account that created the application." "Personal mode apps do not require OAuth app verification, are not subject to the OAuth user cap or 7-day test user token expiration, and do not display the unverified app screen." ([Manage App Audience](https://support.google.com/cloud/answer/15549945); same text in [Get started with the Google Auth Platform](https://support.google.com/cloud/answer/15544987)). Google's verification FAQ lists "Personal mode apps" first under apps that do not need verification ([When is verification not needed](https://support.google.com/cloud/answer/13464323)).
- **Publishing status doesn't apply to Personal.** "Publishing status is not applicable to Internal or Personal projects" ([Manage App Audience](https://support.google.com/cloud/answer/15549945)).
- **Personal is a one-time choice.** A Personal project "cannot be changed to External or Internal, and existing External or Internal applications cannot be switched to Personal." Other accounts get a `client_user_mismatch` error ([Manage App Audience](https://support.google.com/cloud/answer/15549945)). So we need a **new** Google Cloud project created through the Personal mode onboarding page; an existing External project can't be converted.
- **The 7-day rule (what local-dev.md cited) is scoped to External + Testing.** "A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile" ([Using OAuth 2.0: Refresh token expiration](https://developers.google.com/identity/protocols/oauth2)). Testing is also capped at 100 test users, and "Authorizations by a test user will expire seven days from the time of consent" ([Manage App Audience](https://support.google.com/cloud/answer/15549945)).
- **Internal needs an organization.** Internal is for "Projects associated with a Google Cloud Organization" ([Manage App Audience](https://support.google.com/cloud/answer/15549945)), and for "people in your Google Workspace or Cloud Identity organization" ([When is verification not needed](https://support.google.com/cloud/answer/13464323)). A plain @gmail.com account doesn't have one.
- **External + In production without verification is allowed for a small audience.** "Limited Audience apps: If the app is intended for a limited audience (fewer than 100 users), you and your limited number of users can continue using the app without going through verification (users will be allowed to click through 'unverified app' warning screens during sign-in)" ([When is verification not needed](https://support.google.com/cloud/answer/13464323)). The cap is "100 new users in total" over the project's lifetime ([Manage App Audience](https://support.google.com/cloud/answer/15549945)). Full verification of a restricted scope ends in an annual third-party **CASA security assessment** ([Security Assessment](https://support.google.com/cloud/answer/13465431)), which we'd only face if we requested verification. One caution: the same audience page also says a production project "may be subject to verification ... before it may request authorization of sensitive or restricted scopes", so this route is less clear-cut than Personal mode.
- **`gmail.readonly` is a restricted scope** ([Choose Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)). In Personal mode the scope's sensitivity doesn't matter, because verification isn't required.

**Why local-dev.md's "affects production too" is wrong:** that's only true if production uses an External + Testing client. In Personal mode it doesn't apply. Its risk table row ("Gmail refresh token expiry: 7-day expiry in 'Testing'") can be closed with "use Personal mode".

**Refresh tokens can still stop working in Personal mode**, for the general reasons in [Refresh token expiration](https://developers.google.com/identity/protocols/oauth2):

- the token hasn't been used for **six months**;
- the user **changed their password** and the token has Gmail scopes;
- the user revoked access;
- there's a limit of **100 refresh tokens per Google Account per client ID**, and creating a new one silently invalidates the oldest.

Separately, OAuth clients that are "inactive for six months are automatically deleted" ([Manage OAuth Clients](https://support.google.com/cloud/answer/15549257)). Using the app at least weekly avoids both six-month rules. The code should still treat an `invalid_grant` response as "reconnect Gmail", not as a crash.

## Recommendation

**Use the Gmail API with an OAuth client created in Personal mode, scope `gmail.readonly`.** It's free, has no verification and no warning screen, and gives a long-lived refresh token.

1. Create a **new** Google Cloud project via the Personal mode onboarding page and pick the client type there. It creates the project and the OAuth client in one step ([Get started with the Google Auth Platform](https://support.google.com/cloud/answer/15544987), [Manage OAuth Clients](https://support.google.com/cloud/answer/15549257)). Google's codelab says this works with "no Cloud Billing account" ([Workspace MCP codelab](https://codelabs.developers.google.com/google-workspace-mcp-antigravity)). Enable the Gmail API in that project.
2. Do the consent once on the laptop with `access_type=offline` to get a refresh token. Store the client secret and refresh token in SSM Parameter Store (SecureString), as local-dev.md already plans for secrets.
3. In Gmail, add a filter that puts alerts from LinkedIn, Indeed and jobs-in.nl under one label (for example `job-alerts`). The refresh Lambda lists messages with `q=label:job-alerts` and remembers processed message IDs in DynamoDB, so `gmail.readonly` is enough. Use `gmail.modify` only if you want the app to mark emails read or relabel them. It's also restricted, which doesn't matter in Personal mode ([scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)).
4. If Google returns `invalid_grant`, show a "Reconnect Gmail" state in the UI and redo step 2.

Why this is better than the alternatives below: it needs no domain, no app password and no second mailbox, and it's the setup Google itself documents for "building an application solely for your own use". The learning value is good too: real OAuth 2.0 (authorization code, refresh tokens, scopes), which carries over to other APIs.

## Options compared

| Option | Durable? | Setup effort | Cost / month | Security | Notes |
|---|---|---|---|---|---|
| **Gmail API, Personal mode** (recommended) | Yes: no 7-day expiry; only the six-month idle, password-change and revocation rules apply ([OAuth2](https://developers.google.com/identity/protocols/oauth2)) | Low | $0 | Token scoped to read-only Gmail; only your account can use the client | One-time choice, needs a new project ([audience](https://support.google.com/cloud/answer/15549945)) |
| Gmail API, External + Testing | **No**: re-consent every 7 days ([OAuth2](https://developers.google.com/identity/protocols/oauth2)) | Low | $0 | Same | What local-dev.md described; fine for a quick experiment only |
| (a) Gmail API, External + In production, unverified | Yes, no 7-day expiry | Low | $0 | Same, but you click through an "unverified app" warning | Allowed under 100 users ([verification not needed](https://support.google.com/cloud/answer/13464323)). Google's audience page leaves room for it to demand verification for restricted scopes; Personal mode has no such ambiguity |
| (b) Narrower scopes | n/a | – | – | – | Doesn't help: every Gmail scope that can read messages (`gmail.readonly`, `gmail.modify`, `gmail.metadata`, `mail.google.com`) is **restricted**. `gmail.metadata` excludes the body, which we need, and the non-sensitive `gmail.labels` can't read messages ([scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)) |
| (c) IMAP + app password | Mostly: an app password is revoked when you change the Google password ([app passwords](https://support.google.com/accounts/answer/185833)) | Low–medium (2-Step Verification, IMAP client library, MIME parsing) | $0 | **Weakest**: a 16-digit password with full mailbox access. Google says app passwords "aren't recommended and are unnecessary in most cases" ([app passwords](https://support.google.com/accounts/answer/185833)) | IMAP is always on for personal accounts since January 2025, but Gmail "no longer supports third-party apps or devices which require you to share your Google username and password" and steers clients to Sign in with Google ([Gmail in other clients](https://support.google.com/mail/answer/7126229)). Not available with Advanced Protection or security-key-only 2-Step Verification |
| (d) Gmail filter forwards to an Amazon SES receiving address | Yes: no Google tokens at all | High: buy a domain, Route 53 hosted zone, MX record, SES receipt rule to S3 / Lambda, then confirm Gmail's verification link | Domain (annual, price varies by TLD, [Route 53 pricing](https://aws.amazon.com/route53/pricing/)) + hosted zone $0.50 ([Route 53 pricing](https://aws.amazon.com/route53/pricing/)) + inbound $0.10 per 1,000 emails ([SES pricing](https://aws.amazon.com/ses/pricing/)) ≈ EUR 1.5–2/month (estimate, assuming a domain around $15/year) | Good: Google credentials never leave Google | Gmail filters can "Forward it" to a verified address ([auto-forwarding](https://support.google.com/mail/answer/10957)). Use classic receipt rules, **not** the Mail Manager open ingress endpoint at $50/month ([SES pricing](https://aws.amazon.com/ses/pricing/)). Good AWS learning, but the most moving parts |
| (e) Google Apps Script pushes to the app | Yes (runs under your own account) | Medium: script plus a time-driven trigger that reads the label with `GmailApp` and POSTs to an authenticated endpoint on the API | $0 | Need a shared secret on a public endpoint | Consumer quotas: 20,000 email reads/day, 20,000 URL Fetch calls/day, 90 min trigger runtime/day ([Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas)). Flips the flow from "pull on refresh" to "push on schedule", which doesn't match the refresh-button design, and the logic lives outside the repo |

## Sources

- Google Cloud Help, Manage App Audience (user types, publishing status, Testing 7-day expiry, user cap): https://support.google.com/cloud/answer/15549945
- Google Cloud Help, Get started with the Google Auth Platform (Personal mode quick setup): https://support.google.com/cloud/answer/15544987
- Google Cloud Help, Manage OAuth Clients (Personal mode tip, unused client deletion): https://support.google.com/cloud/answer/15549257
- Google Cloud Help, When is verification not needed: https://support.google.com/cloud/answer/13464323
- Google Cloud Help, Security Assessment (CASA for restricted scopes): https://support.google.com/cloud/answer/13465431
- Google for Developers, Using OAuth 2.0 to Access Google APIs (refresh token expiration): https://developers.google.com/identity/protocols/oauth2
- Google for Developers, Choose Gmail API scopes (last updated 2026-09-10): https://developers.google.com/workspace/gmail/api/auth/scopes
- Google Codelab, Workspace MCP servers (Personal mode needs no billing account): https://codelabs.developers.google.com/google-workspace-mcp-antigravity
- Google Account Help, Sign in with app passwords: https://support.google.com/accounts/answer/185833
- Gmail Help, Add Gmail to another email client (IMAP always on, password sign-in deprecated): https://support.google.com/mail/answer/7126229
- Gmail Help, Automatically forward Gmail messages to another account: https://support.google.com/mail/answer/10957
- Google Apps Script quotas: https://developers.google.com/apps-script/guides/services/quotas
- Amazon SES pricing: https://aws.amazon.com/ses/pricing/
- Amazon Route 53 pricing: https://aws.amazon.com/route53/pricing/
