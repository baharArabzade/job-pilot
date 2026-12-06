# How can the whole app run and be tested locally before deploying?

Research for [#17](https://github.com/baharArabzade/job-pilot/issues/17). Researched 6 Dec 2026. Builds on the production setup chosen in [#5](https://github.com/baharArabzade/job-pilot/issues/5) ([aws-setup.md](https://github.com/baharArabzade/job-pilot/blob/research/aws-setup/docs/research/aws-setup.md)): S3 + CloudFront SPA, API Gateway HTTP API + Lambda, DynamoDB on-demand, Cognito with a JWT authorizer, an async refresh Lambda with status polling, SSM Parameter Store, Bedrock, Apify + Gmail API as **Job Sources**, CDK in TypeScript.

## Question

How can the frontend, API, data, auth, LLM calls and **Job Source** fetching all run and be tested on a Mac laptop, so that deploying to AWS is the last step rather than the way to find bugs? Options are judged on closeness to production, simplicity for a backend beginner, cost (must be free), and learning value.

## Recommendation

**Write the API as one Hono app with plain TypeScript handlers, run it locally as a normal Node server with `@hono/node-server`, and wrap the same app with `@hono/aws-lambda` for Lambda. Use DynamoDB Local in Docker for data, a dev-only auth stub instead of Cognito, and small "ports" (interfaces) with fake and real adapters for Bedrock, Apify, Gmail and the async refresh. Test with Vitest: unit tests with `aws-sdk-client-mock`, integration tests against DynamoDB Local, and CDK assertion tests for the infrastructure. Keep AWS SAM CLI as an optional pre-deploy smoke test, and skip LocalStack and SST.**

Why:

1. **Fast and simple.** A local Node server restarts in about a second, works with breakpoints, and needs no Docker for the API itself. Hono supports both targets officially: the Node adapter ([Hono: Node.js](https://hono.dev/docs/getting-started/nodejs)) and the Lambda adapter, which shows deploying with CDK's `NodejsFunction` ([Hono: AWS Lambda](https://hono.dev/docs/getting-started/aws-lambda)). The routes and handlers are identical in both; only the 3-line entry file differs.
2. **Close to production where it matters.** The real risk areas are data access and the DynamoDB data model. DynamoDB Local is AWS's own downloadable DynamoDB, and "except for the endpoint, applications that run with the downloadable version … should also work with the DynamoDB web service" ([usage notes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.UsageNotes.html)). The same AWS SDK v3 code talks to it; only `AWS_ENDPOINT_URL_DYNAMODB` changes, which the SDK reads by itself ([service-specific endpoints](https://docs.aws.amazon.com/sdkref/latest/guide/feature-ss-endpoints.html); JavaScript v3 and Boto3 are both listed as supported).
3. **Free.** DynamoDB Local, Hono, Vitest and SAM CLI are free. LocalStack's free tier (Hobby) does not cover the pieces you would want it for (see [LocalStack](#localstack-in-december-2026)). SST's dev mode deploys into a real AWS account.
4. **Learning value.** You learn the parts that transfer: HTTP routing, the AWS SDK, DynamoDB modelling, dependency injection with ports and adapters, mocking, and how API Gateway hands a Lambda its event and JWT claims. Emulators hide less of this, but they also teach mostly emulator quirks.

## Day-to-day workflow

One-time setup:

1. Install Node (LTS), Docker (any runtime), the AWS CLI v2. AWS SAM CLI is optional.
2. `docker compose up -d` starts DynamoDB Local on port 8000 ([Docker Compose example in the AWS docs](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html)). A `db:create` script creates the table using a shared `tableSchema.ts` that the CDK stack also imports, so local and production keys and indexes cannot drift.
3. Copy `.env.example` to `.env.local` (gitignored). Defaults: `APP_ENV=local`, `AUTH_MODE=dev`, `LLM=fake`, `JOB_SOURCES=fake`, `AWS_ENDPOINT_URL_DYNAMODB=http://localhost:8000`, dummy AWS keys for DynamoDB Local (it needs any credentials; the key may contain only letters and numbers ([usage notes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.UsageNotes.html))).
4. Later, when you want real Bedrock calls: create an IAM Identity Center user and run `aws configure sso` to get a named profile (for example `job-pilot-dev`); `aws sso login --profile job-pilot-dev` refreshes it ([CLI SSO setup](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sso.html)). The SDK's default credential chain picks it up via `AWS_PROFILE` ([SDK credentials](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/setting-credentials-node.html)). No long-lived access keys on the laptop.

Every day:

1. `docker compose up -d` (DynamoDB Local), then `npm run dev`, which starts the API (`tsx watch` on the Node entry, reading `.env.local` (Node also supports `--env-file` natively ([Node CLI](https://nodejs.org/api/cli.html)))) and the Vite dev server for the frontend.
2. The frontend calls `/api/*`. Vite's `server.proxy` forwards that to the local API ([Vite server options](https://vite.dev/config/server-options)), which mirrors production where CloudFront can route `/api/*` to API Gateway on the same origin, so no CORS config in either place.
3. Pressing refresh in the UI starts the refresh in-process (fire-and-forget) and the UI polls the refresh status item in DynamoDB Local, the same flow as production.
4. Fake adapters return recorded **Jobs** and deterministic **Match Scores**, so the whole app works offline and costs nothing. Flip `LLM=bedrock` or `JOB_SOURCES=real` in `.env.local` when you want to try the real services for a few calls.
5. `npm test` (Vitest, watch mode while coding). Before pushing: `npm run test:all` runs unit, integration (DynamoDB Local) and CDK tests, plus `cdk synth`.
6. Optional, before the first deploy or after infra changes: `cdk synth --no-staging` then `sam local start-api -t cdk.out/<Stack>.template.json` to run the real Lambda bundle in a Lambda-like container ([CDK + SAM local testing](https://docs.aws.amazon.com/cdk/v2/guide/testing-locally-with-sam-cli.html)).

## Options compared

### Running the API (Lambda handlers) locally

| Option | Closeness to prod | Beginner simplicity | Cost | Notes |
| --- | --- | --- | --- | --- |
| **Hono app on Node (`@hono/node-server`) + same app via `@hono/aws-lambda`** (recommended) | Medium: same code, but not a Lambda runtime and no API Gateway in front | High | Free | Fast reload, normal debugger. Hono gives Lambda event access through `c.env.event` ([docs](https://hono.dev/docs/getting-started/aws-lambda)). Current npm versions: `hono` 4.13, `@hono/aws-lambda` 1.0, `@hono/node-server` 2.1 (npm registry, Dec 2026). |
| Plain Express locally calling the handlers | Medium | Medium | Free | Works, but you write and maintain an event-translation layer yourself; Hono already does this. |
| **AWS SAM CLI `sam local start-api` on `cdk synth` output** | High for Lambda runtime and bundle; partial for API Gateway | Medium (needs Docker, a synth step) | Free | Officially supported for CDK: `cdk synth --no-staging`, then `sam local invoke` / `start-api` / `start-lambda` with `-t ./cdk.out/<Stack>.template.json` ([CDK guide](https://docs.aws.amazon.com/cdk/v2/guide/testing-locally-with-sam-cli.html), [getting started](https://docs.aws.amazon.com/cdk/v2/guide/testing-locally-getting-started.html)). SAM supports CDK apps for "local testing of Lambda Event Functions" ([SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli.html)). Runs functions in Docker; new container per request unless `--warm-containers` ([start-api](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-local-start-api.html), [reference](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-cli-command-reference-sam-local-start-api.html)). Only **Lambda authorizers** are documented as emulated, and even those "without 100% fidelity"; the Cognito JWT authorizer is not. Latest release v1.174.1, 25 Nov 2026 ([GitHub releases](https://github.com/aws/aws-sam-cli/releases)). |
| SST `sst dev` (Live) | Very high (real AWS) | Medium | Small AWS cost; needs an AWS account | `sst dev` deploys the app to AWS, replaces Lambdas with stubs, and proxies invocations to your laptop via AppSync Events ([SST Live](https://sst.dev/docs/live/)). Not local-first, and SST defines infra with its own components on **Pulumi**, not CDK ([What is SST](https://sst.dev/docs/)), so it would replace the chosen IaC. npm `sst` is at 4.17 (Dec 2026). |
| LocalStack (whole stack emulated) | High in theory | Low | Free tier lacks needed services | See next section. |

### LocalStack in December 2026

LocalStack changed its licensing on **23 March 2026**: there is now a single image and every start needs a LocalStack account and auth token, including local and CI use ([2026.03.0 release](https://blog.localstack.cloud/localstack-for-aws-release-2026-03-0/), [migration post](https://blog.localstack.cloud/localstack-single-image-next-steps/), [auth token docs](https://docs.localstack.cloud/aws/getting-started/auth-token/)). The legacy Community image no longer gets updates, including security patches. The free **Hobby** plan is for non-commercial use, comparable to the old Community edition; Base is $39/month per licence ([pricing](https://www.localstack.cloud/pricing)).

Per-service tiers in the LocalStack docs, for the services job-pilot uses:

| Service | Lowest LocalStack plan |
| --- | --- |
| Lambda, DynamoDB, SSM Parameter Store | Hobby (free) ([Lambda](https://docs.localstack.cloud/aws/services/lambda/), [DynamoDB](https://docs.localstack.cloud/aws/services/dynamodb/), [SSM](https://docs.localstack.cloud/aws/services/ssm/)) |
| API Gateway **HTTP API (V2)** | Base, paid ([API Gateway](https://docs.localstack.cloud/aws/services/apigateway/)) |
| Cognito user pools | Base, paid ([Cognito](https://docs.localstack.cloud/aws/services/cognito-idp/)) |
| Bedrock | Ultimate, paid ([Bedrock](https://docs.localstack.cloud/aws/services/bedrock/)) |

So on the free plan LocalStack cannot emulate exactly the pieces that are hard to fake (HTTP API + JWT authorizer, Cognito, Bedrock), and for DynamoDB it gives you nothing that DynamoDB Local doesn't. It adds an account, a token, and a large container for little gain here.

### Data: DynamoDB Local (Docker vs jar) vs LocalStack

- **DynamoDB Local in Docker** (recommended): `amazon/dynamodb-local` image, Compose file in the AWS docs; `-sharedDb` for one file shared by all clients, `-dbPath` to persist, `-inMemory` for throwaway test runs ([download and run](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html), [usage notes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.UsageNotes.html)). Current major version is v3.x.
- **DynamoDB Local jar**: same engine, no Docker, but needs Java 17+ ([download and run](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html)). Fine if you'd rather not run Docker.
- **LocalStack DynamoDB**: free on Hobby, but needs the account/token and gives no advantage for this app.

Known differences of DynamoDB Local you should not rely on: throughput is ignored, table operations are instant, reads appear strongly consistent even when they are not, parallel scans are not supported, `TransactionConflictException` is never thrown, and the 1 MB query limit on indexes is computed on the whole item ([usage notes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.UsageNotes.html)).

### Auth: skipping or faking Cognito safely

In production the API Gateway JWT authorizer validates `iss`, `aud`/`client_id`, expiry and signature, then passes the claims to Lambda at `event.requestContext.authorizer.jwt.claims` ([JWT authorizers](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html), [payload format 2.0](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-develop-integrations-lambda.html)). The Lambda never verifies the token itself. That gives a clean seam:

- One function, `getCurrentUser(c)`, is the only place handlers read the user. In Lambda it reads `c.env.event.requestContext.authorizer.jwt.claims.sub`.
- Locally, a `devAuth` middleware sets a fixed fake user instead. It is mounted **only in the Node entry file**, which is never bundled into Lambda, and additionally refuses to run if `AWS_LAMBDA_FUNCTION_NAME` is set (Lambda always sets it ([Lambda env vars](https://docs.aws.amazon.com/lambda/latest/dg/configuration-envvars.html))). Fail closed: if the Lambda entry sees no claims, return 401.
- The frontend gets a matching `VITE_AUTH_MODE=dev` that skips the Cognito redirect.
- Optional, closer to prod later: once a dev Cognito user pool is deployed, the local server can verify real tokens with `aws-jwt-verify` (AWS's library for verifying Cognito JWTs ([aws-jwt-verify](https://github.com/awslabs/aws-jwt-verify))) to test the real login flow from localhost.

For a single-user app this is enough; the authorizer config itself is checked by CDK assertion tests and once after deploy.

### LLM: real Bedrock from the laptop vs a fake adapter

- Define an `LlmClient` port (`scoreJob(profile, job) → { matchScore, matchReason }`, `writeCoverLetter(...)`).
- **Fake adapter** (default locally and in all automated tests): deterministic **Match Score** and **Match Reason** from simple rules. Free, offline, stable assertions.
- **Bedrock adapter**: the same code runs on the laptop with the SSO profile and in Lambda with its IAM role, because both go through the SDK's default credential chain ([SDK credentials](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/setting-credentials-node.html)). Use it manually to tune prompts. Bedrock enables most models by default, but Anthropic models earlier than Claude Opus 4.7 need the one-time First Time Use form, the account needs a valid payment method, and the first call triggers a Marketplace subscription that can take up to 15 minutes ([model access](https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html)). Costs are the same per-token Bedrock prices as in production (#4), so a few test calls are cents.
- A small, opt-in "contract test" (`npm run test:live`) calls Bedrock once with a fixture **Job** and checks the response parses. Not part of the default test run.

### Job Sources: Apify and Gmail locally

- Same pattern: a `JobSource` port with fake adapters that return recorded JSON fixtures (one Apify dataset sample, one Gmail alert email), and real adapters.
- Real Apify locally: the API token goes in `.env.local`. Real Gmail locally: the OAuth client and refresh token go in `.env.local`. Google issues refresh tokens that **expire after 7 days** when the OAuth consent screen is External + "Testing" and Gmail scopes are requested ([Google OAuth 2.0: refresh token expiration](https://developers.google.com/identity/protocols/oauth2)). This affects production too, not just local dev (see risks).
- Parsers (Apify item → **Job**, alert email HTML → **Jobs**) are pure functions and get thorough unit tests against the fixtures; this is where most refresh bugs will live.

### Config and secrets: same code locally and in Lambda

- One `config.ts` that reads and validates `process.env` at startup (for example with a schema library) and exports typed values. Handlers never read `process.env` directly.
- AWS endpoints: no code branches. Locally `AWS_ENDPOINT_URL_DYNAMODB` points the SDK at DynamoDB Local; in Lambda it is unset and the SDK uses the real endpoint ([service-specific endpoints](https://docs.aws.amazon.com/sdkref/latest/guide/feature-ss-endpoints.html)). The region comes from `AWS_REGION`, which Lambda sets ([Lambda env vars](https://docs.aws.amazon.com/lambda/latest/dg/configuration-envvars.html)).
- Secrets: `getSecret('APIFY_TOKEN')` returns the env var if set (local), otherwise reads the SSM parameter named in the env (Lambda, cached per cold start).
- Async refresh: a `RefreshStarter` port. Lambda adapter calls `Invoke` with `InvocationType=Event`; local adapter calls the refresh handler in-process without awaiting. The refresh handler and the DynamoDB status item are the same code in both.
- Feature switches (`AUTH_MODE`, `LLM`, `JOB_SOURCES`) are chosen only in the two entry files (Node vs Lambda), so production can't accidentally use fakes.

## Testing approach

All tests run with **Vitest** ([guide](https://vitest.dev/guide/); npm `vitest` 5.1, Dec 2026). It shares config with Vite, which you already know from the frontend. The pyramid, from many and fast to few and slow:

1. **Unit tests (most tests, no Docker).** Pure logic: **Filters**, parsers for Apify and Gmail fixtures, prompt building, mapping LLM output to **Match Score**/**Match Reason**, **Application** status rules. Where code calls AWS, use `aws-sdk-client-mock` to stub SDK v3 clients per command (it has Vitest matchers and DynamoDB DocumentClient support, and is recommended by the AWS SDK for JavaScript team ([aws-sdk-client-mock](https://github.com/m-radzikowski/aws-sdk-client-mock); npm 4.1)). Example: check that `startRefresh` sends `InvokeCommand` with `InvocationType: 'Event'`.
2. **API tests (no network).** Call the Hono app directly with `app.request('/api/jobs')` using fake adapters and DynamoDB Local; this tests routing, validation and status codes. Add a couple of tests that feed a sample HTTP API v2.0 event (with `authorizer.jwt.claims`) into the Lambda `handler` to prove the Lambda entry wiring and the 401-without-claims rule ([payload format](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-develop-integrations-lambda.html)).
3. **Integration tests against DynamoDB Local.** The repository layer (save/query **Jobs**, **Applications**, refresh status, GSIs, conditional writes) runs against a real DynamoDB Local with a fresh table per test file. This is where "tested locally" earns its meaning, since mocked DynamoDB can't catch wrong key expressions. Remember the differences listed above (no transaction conflicts, consistent-looking reads).
4. **Infrastructure tests with CDK assertions.** `Template.fromStack(stack)` plus fine-grained checks: the HTTP API routes use the JWT authorizer, the refresh Lambda timeout is long enough, the API Lambda may `lambda:InvokeFunction` only the refresh function, the table is `PAY_PER_REQUEST`, log retention is set. Add one snapshot test (`expect(template.toJSON()).toMatchSnapshot()`) to make any infra change visible in review ([CDK testing](https://docs.aws.amazon.com/cdk/v2/guide/testing.html)).
5. **Optional smoke test with SAM CLI** before deploys: `sam local invoke`/`start-api` on the synthesized template to catch bundling/runtime problems (wrong handler path, missing dependency in the esbuild bundle) ([CDK + SAM](https://docs.aws.amazon.com/cdk/v2/guide/testing-locally-with-sam-cli.html)).
6. **Opt-in live tests** (`test:live`): one real Bedrock call, one real Apify call. Run manually, never in CI by default.
7. **Frontend**: Vitest component tests; optionally one Playwright end-to-end flow against the local stack later.

In CI (GitHub Actions), steps 1–4 run on every push; DynamoDB Local runs as a service container.

## Risks and gaps vs production

What local testing will **not** catch, and how to cover it:

| Gap | Why | Mitigation |
| --- | --- | --- |
| IAM permissions | Locally you use your SSO profile (or no AWS at all), not the Lambda's role | CDK assertion tests on policies; first deploy to a dev stage and try every route once |
| JWT authorizer and Cognito config | Not emulated by SAM CLI or free LocalStack | CDK assertions; test the real login on the deployed dev stage; optionally `aws-jwt-verify` locally against a dev user pool |
| API Gateway behaviour (30 s timeout, payload limits, CORS, CloudFront `/api/*` routing) | Local Node server has no gateway | Keep the async refresh design; smoke test after deploy |
| Lambda runtime and bundling | Node server runs TypeScript via `tsx`, not the esbuild bundle in the Lambda runtime | Optional `sam local` smoke test; API tests that call the Lambda `handler` |
| Async invoke semantics (retries, 30-min timeout) | Local refresh runs in-process | Make the refresh idempotent; unit test that the invoke uses `Event` |
| DynamoDB edge cases | DynamoDB Local differs (consistency, transactions, limits) | Don't depend on read-after-write without `ConsistentRead`; handle conditional-check failures |
| Bedrock model access | Laptop and Lambda can differ in region/model access | Same region in both; one live call from Lambda after first deploy |
| Gmail refresh token expiry | 7-day expiry in "Testing" publishing status | Separate decision (see new questions) |
| Cost of accidental real calls | Real adapters cost money | Fakes are the default; real modes are explicit env flags |

## Sources

- AWS DynamoDB: [Deploying DynamoDB locally](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html), [DynamoDB local usage notes](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.UsageNotes.html)
- AWS SDKs: [Service-specific endpoints](https://docs.aws.amazon.com/sdkref/latest/guide/feature-ss-endpoints.html), [SDK for JavaScript v3 credentials in Node.js](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/setting-credentials-node.html)
- AWS CLI: [Configure IAM Identity Center (SSO)](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sso.html)
- AWS CDK: [Local testing with SAM CLI](https://docs.aws.amazon.com/cdk/v2/guide/testing-locally-with-sam-cli.html), [Getting started with local testing](https://docs.aws.amazon.com/cdk/v2/guide/testing-locally-getting-started.html), [Testing CDK applications](https://docs.aws.amazon.com/cdk/v2/guide/testing.html)
- AWS SAM: [SAM CLI overview](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli.html), [sam local start-api](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-local-start-api.html), [start-api reference](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-cli-command-reference-sam-local-start-api.html), [releases](https://github.com/aws/aws-sam-cli/releases)
- API Gateway: [JWT authorizers for HTTP APIs](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html), [Lambda proxy integrations / payload format](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-develop-integrations-lambda.html)
- Lambda: [Environment variables (reserved)](https://docs.aws.amazon.com/lambda/latest/dg/configuration-envvars.html)
- Bedrock: [Model access](https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html)
- LocalStack: [2026.03.0 release](https://blog.localstack.cloud/localstack-for-aws-release-2026-03-0/), [Single image next steps](https://blog.localstack.cloud/localstack-single-image-next-steps/), [Auth token](https://docs.localstack.cloud/aws/getting-started/auth-token/), [Pricing](https://www.localstack.cloud/pricing), service pages: [API Gateway](https://docs.localstack.cloud/aws/services/apigateway/), [Cognito](https://docs.localstack.cloud/aws/services/cognito-idp/), [Bedrock](https://docs.localstack.cloud/aws/services/bedrock/), [Lambda](https://docs.localstack.cloud/aws/services/lambda/), [DynamoDB](https://docs.localstack.cloud/aws/services/dynamodb/), [SSM](https://docs.localstack.cloud/aws/services/ssm/)
- SST: [What is SST](https://sst.dev/docs/), [Live](https://sst.dev/docs/live/)
- Hono: [AWS Lambda](https://hono.dev/docs/getting-started/aws-lambda), [Node.js](https://hono.dev/docs/getting-started/nodejs)
- Testing: [Vitest guide](https://vitest.dev/guide/), [aws-sdk-client-mock](https://github.com/m-radzikowski/aws-sdk-client-mock), [aws-jwt-verify](https://github.com/awslabs/aws-jwt-verify)
- Frontend/Node: [Vite server options (`server.proxy`)](https://vite.dev/config/server-options), [Node.js CLI (`--env-file`)](https://nodejs.org/api/cli.html)
- Google: [Using OAuth 2.0 to access Google APIs (refresh token expiration)](https://developers.google.com/identity/protocols/oauth2)
- Package versions: npm registry (`https://registry.npmjs.org/<package>/latest`), checked 6 Dec 2026
