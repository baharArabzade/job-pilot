# What AWS setup fits a single-user app under EUR 10 a month?

Research for [#5](https://github.com/baharArabzade/job-pilot/issues/5). Researched 6 Dec 2026. Prices are in USD for **eu-central-1 (Frankfurt)**, taken from the official AWS Price List API ([`offers/v1.0/aws/<service>/current/eu-central-1/index.json`](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/eu-central-1/index.json)) or from the AWS pricing pages linked below. At these small amounts the USD/EUR exchange rate does not change any conclusion.

## Question

Which AWS architecture fits job-pilot: one user, a responsive frontend, an API, a database (**Jobs**, **Applications**, **Profile**, **Match Scores**, **Cover Letters**), LLM calls, and a user-pressed refresh that fetches **Jobs** from **Job Sources**, plus reading a **Manual Job** from a pasted link? Constraints: no scheduled jobs, EU region, total AWS + LLM under EUR 10/month, and the project should teach backend, AWS, infrastructure as code (IaC) and CI/CD.

Inputs from sibling tickets that shape the answer:

- [#2](https://github.com/baharArabzade/job-pilot/issues/2) settled Job Sources on **Apify actors** (LinkedIn, Indeed) and the **Gmail API** for alert emails (jobs-in.nl). So the refresh mostly calls external HTTP APIs, and **SES inbound email is not needed**. A headless browser on AWS is only a possible fallback for **Manual Jobs** ([#3](https://github.com/baharArabzade/job-pilot/issues/3), still open).
- [#4](https://github.com/baharArabzade/job-pilot/issues/4) settled LLM calls on **Amazon Bedrock** (about $1.50/month). Lambda can call Bedrock with its IAM role, so there is no LLM API key to store.

## Recommendation

**Serverless: S3 + CloudFront (Free flat-rate plan) for a static SPA, API Gateway HTTP API + Lambda for the API, DynamoDB on-demand for data, Cognito for login, and a separate asynchronous "refresh" Lambda. Define everything with AWS CDK in TypeScript and deploy from GitHub Actions using OIDC.**

Estimated AWS cost: **about $0.30–$0.50/month** (without a custom domain), leaving roughly EUR 9 for Bedrock and Apify.

Why this one:

1. **Cost.** It is the only option that is near $0 at idle *after* the free credits. Lambda (1M requests + 400,000 GB-s/month), DynamoDB (25 GB storage), CloudWatch Logs (5 GB) and Cognito (10,000 MAU) have always-free allowances, and CloudFront has a $0 flat-rate plan. Every option with an always-on box or load balancer costs $7–$30/month before doing anything (see [Options compared](#options-compared)).
2. **Learning value.** You build each backend piece yourself: HTTP routing, auth with JWTs, IAM least-privilege roles, a NoSQL data model, async jobs, container images, IaC and an OIDC deploy pipeline. These are the AWS skills that show up in backend and full-stack job ads, and none of them is hidden behind a platform.
3. **Operational simplicity.** No servers to patch and no OS to update. The trade-off is more pieces to wire up, which IaC handles and which is the point of the learning goal.
4. **Fit with refresh and scraping.** A refresh can take minutes (Apify runs, Gmail reads, several Match Scores). API Gateway HTTP APIs have a hard **30-second integration timeout** ([quotas](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html)), so the API Lambda should start a refresh Lambda **asynchronously** (`InvocationType=Event`, Lambda answers `202` immediately and the function can run up to its timeout, now up to 30 minutes ([async invocation](https://docs.aws.amazon.com/lambda/latest/dg/invocation-async.html), [Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html))). The frontend polls a "refresh status" item in DynamoDB. If #3 ever needs a real browser, a container-image Lambda with Chromium fits (see [Headless browser](#headless-browser-on-lambda)).

Region: **eu-central-1 (Frankfurt)** or eu-west-1 (Ireland). Both support every service used here; prices below are Frankfurt.

Frontend note: this assumes the frontend is built as **static files** (a Vue/React SPA, or Nuxt with static generation). Server-side rendering would need compute behind CloudFront (Lambda or Amplify) and adds cost and complexity for no benefit to a single logged-in user. This interacts with [#7](https://github.com/baharArabzade/job-pilot/issues/7).

## Architecture sketch

```mermaid
flowchart LR
  user[Phone / laptop browser]
  subgraph edge[CloudFront Free plan]
    cf[CloudFront distribution]
  end
  s3[(S3: built SPA)]
  cognito[Cognito user pool<br/>managed login]
  api[API Gateway HTTP API<br/>JWT authorizer]
  apiFn[API Lambda]
  refreshFn[Refresh Lambda<br/>async, up to 30 min]
  fetchFn[Manual Job fetch Lambda<br/>optional Chromium container]
  ddb[(DynamoDB on-demand)]
  ssm[SSM Parameter Store<br/>Apify + Gmail tokens]
  bedrock[Amazon Bedrock]
  ext[Apify API / Gmail API]

  user --> cf --> s3
  user -- sign in --> cognito
  user -- "fetch + JWT" --> api --> apiFn
  apiFn --> ddb
  apiFn -- "Invoke (Event)" --> refreshFn
  apiFn --> fetchFn
  refreshFn --> ext
  refreshFn --> bedrock
  refreshFn --> ddb
  refreshFn --> ssm
  fetchFn --> ddb

  gha[GitHub Actions] -- OIDC role --> cdk[CDK deploy / CloudFormation]
```

The API can also be routed through the same CloudFront distribution (path `/api/*`) so the frontend and API share one origin and there are no CORS headers to configure. That is optional.

## Cost estimate

Assumed usage: 3 refreshes/day, each refresh Lambda at 2 GB memory for 90 s; about 5,000 API calls/month; a few hundred Jobs per month in DynamoDB; one container image of about 1 GB.

| Service | What it does here | Price (Frankfurt) | Est. $/month |
| --- | --- | --- | --- |
| CloudFront | Serves the SPA over HTTPS, TLS certificate, DDoS protection | **Free flat-rate plan: $0**, 1M requests + 100 GB, includes 5 GB S3 storage credit and Route 53 DNS if you attach a hosted zone ([pricing](https://aws.amazon.com/cloudfront/pricing/), [plan docs](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html)) | 0.00 |
| S3 | Stores the built frontend | Covered by the 5 GB S3 credit above | 0.00 |
| API Gateway HTTP API | Routes `/api/*` to Lambda, checks JWTs | $1.20 per million requests; 1M/month free for 12 months for new customers ([pricing](https://aws.amazon.com/api-gateway/pricing/), Price List API) | 0.01 |
| Lambda | API, refresh, Manual Job fetch | $0.20/M requests, $0.0000166667/GB-s (x86) or $0.0000133334 (Arm); always free 1M requests + 400,000 GB-s ([pricing](https://aws.amazon.com/lambda/pricing/)). ~16,500 GB-s/month is about 4% of the free allowance; even with no free tier it would be ~$0.28 | 0.00 |
| DynamoDB on-demand | Jobs, Applications, Profile, Match Scores, Cover Letters, refresh status | $0.7625/M writes, $0.1525/M reads, first 25 GB storage free ([pricing](https://aws.amazon.com/dynamodb/pricing/on-demand/), Price List API) | 0.05 |
| Cognito user pool | Login for one user | Lite/Essentials free up to 10,000 MAU, not limited to 12 months ([pricing](https://aws.amazon.com/cognito/pricing/)) | 0.00 |
| ECR (only if a Chromium container is used) | Stores the Lambda container image | $0.10 per GB-month ([pricing](https://aws.amazon.com/ecr/pricing/)); keep 1–2 images with a lifecycle rule | 0.10–0.20 |
| CloudWatch Logs | Lambda logs | 5 GB/month free ([pricing](https://aws.amazon.com/cloudwatch/pricing/)); set log retention to e.g. 14 days | 0.00 |
| SSM Parameter Store | Apify token, Gmail OAuth refresh token | Standard parameters: no additional charge ([pricing](https://aws.amazon.com/systems-manager/pricing/)) | 0.00 |
| AWS Budgets | Cost alerts | Budget monitoring and notifications are free ([pricing](https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/)) | 0.00 |
| CDK bootstrap resources | S3 bucket + ECR repo that CDK uses for deploy assets | A few MB in S3, small image layers in ECR | ~0.05 |
| **Total AWS** | | | **≈ 0.30–0.50** |

Not included: Bedrock (~$1.50/month per #4) and Apify (within its $5 free credit per #2). A custom domain is optional; without one, the app runs on the `*.cloudfront.net` and Cognito-provided domains. A domain adds a yearly registration fee that depends on the TLD ([Route 53 pricing](https://aws.amazon.com/route53/pricing/)).

### Free tier rules that matter (verified Dec 2026)

- Since **15 July 2025**, new AWS accounts get **$100 in credits at sign-up plus up to $100 more** for completing activities, and choose a **Free plan** or a **Paid plan** ([Free Tier](https://aws.amazon.com/free/), [billing docs](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html)).
- The **Free plan ends after 6 months or when credits run out**, whichever is first. AWS then **suspends the account**, keeps data for 90 days, and deletes it unless you upgrade ([FAQ](https://aws.amazon.com/free/free-tier-faqs/)). Since job-pilot should keep running, plan to **upgrade to the Paid plan** before then. Leftover credits keep applying until 12 months after sign-up.
- **Always-free** allowances (Lambda, DynamoDB storage, CloudWatch Logs, Cognito) continue on the Paid plan. That is why the recommended stack stays near $0 after the credits are gone.
- The Paid plan's project **spend limit starts at $20** ([FAQ](https://aws.amazon.com/free/free-tier-faqs/)), above this project's budget. Use an AWS Budgets alert at ~$5 and ~$10 instead (ticket [#6](https://github.com/baharArabzade/job-pilot/issues/6)).
- Accounts that already exist or existed before are **not eligible** for the Free plan or the credits ([FAQ](https://aws.amazon.com/free/free-tier-faqs/)).
- New accounts start with **reduced Lambda concurrency and memory quotas** that AWS raises automatically with usage ([Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)). If a 2 GB Chromium function is rejected at first, that is why.

## Options compared

Monthly cost is the steady state after free credits, in Frankfurt, for this app's tiny load.

| Option | Idle cost / month | Learning value | Ops simplicity | Fit with refresh / scraping |
| --- | --- | --- | --- | --- |
| **(a) S3 + CloudFront + HTTP API + Lambda + DynamoDB** (recommended) | **≈ $0.3–0.5** | High: IAM, JWT auth, NoSQL modelling, async jobs, containers, IaC | Good: no servers; more resources to wire, handled by IaC | Good: async Lambda up to 30 min; Chromium possible in a container image |
| **(b) Amplify Hosting** | $0 on Basic (5 vCPU-hours compute, 100 GB, 1M requests; a resource *pauses* when its allowance is used); Pro is **$20** ([pricing](https://aws.amazon.com/amplify/pricing/)) | Medium-low: the platform hides CloudFront, Lambda and IAM | Very good for the frontend | Weak: no long-running jobs or browser; you still need Lambda for refresh |
| **(c1) App Runner** | n/a | n/a | n/a | **Closed to new customers**; AWS points to ECS Express Mode ([docs](https://docs.aws.amazon.com/apprunner/latest/dg/what-is-apprunner.html)) |
| **(c2) ECS Fargate / ECS Express Mode** | Smallest task (0.25 vCPU, 0.5 GB) always on: ~$10.40 (vCPU $0.04656/h, GB $0.00511/h, [pricing](https://aws.amazon.com/fargate/pricing/)) **+ public IPv4 $3.65** ($0.005/h, [VPC pricing](https://aws.amazon.com/vpc/pricing/)). Express Mode adds an **ALB at $0.027/h ≈ $19.70** ([docs](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html), Price List API) | High: Docker, networking, load balancers | Medium: VPC, task definitions, image pipeline | Very good: no time limit, any browser. Over budget if always on |
| **(d) Lightsail** | $5 (0.5 GB RAM) or **$7 (1 GB)** including IPv4 and 1–2 TB transfer ([pricing](https://aws.amazon.com/lightsail/pricing/)) | Medium: Linux admin, but Lightsail is a simplified side product rather than core AWS | Low: you patch the OS, run the database, set up TLS and backups | Good: long jobs fine, but Chromium needs at least 512 MB and 1,600 MB is recommended ([@sparticuz/chromium](https://github.com/Sparticuz/chromium#readme)), so 1 GB is tight |
| **(d') EC2 (t4g.micro or similar)** | Instance hours + **$3.65 public IPv4** + EBS; similar to or above Lightsail | High for infrastructure basics (VPC, security groups, SSH, systemd) | Low, same as Lightsail | Same as Lightsail |

A worthwhile hybrid: if a headless browser turns out to be needed often, keep (a) and run the browser job as a **Fargate task started on demand** (billed per second, 1-minute minimum ([Fargate pricing](https://aws.amazon.com/fargate/pricing/))). A 1 vCPU / 2 GB task for 3 minutes, 90 times a month costs about $0.25. Start with Lambda; only switch if Lambda's limits get in the way.

### Headless browser on Lambda

- Lambda supports **container images up to 10 GB**, **up to 10,240 MB memory** (one full vCPU at 1,769 MB), **/tmp up to 10,240 MB** and a **timeout up to 30 minutes** ([Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)). The older 250 MB unzipped limit only applies to zip packages, which is why Chromium is usually shipped as a container image or a layer.
- [`@sparticuz/chromium`](https://github.com/Sparticuz/chromium#readme) packages a headless Chromium for Lambda that works with Puppeteer or **Playwright** (`playwright-core`), recommends **≥1,600 MB** memory, and ships Arm64 builds from Chromium v135.
- Keep the browser function **separate** from the API function so the API stays small and starts fast.
- Calling it through API Gateway or CloudFront is limited by their timeouts (30 s for HTTP API, 30 s default origin response timeout on CloudFront ([origin settings](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/DownloadDistValuesOrigin.html))). For anything longer, use the same async-plus-poll pattern as refresh.

### Inbound email (SES), for completeness

#2 chose the Gmail API instead, so SES receiving is not in the recommendation. If it were needed: SES receiving is available in Frankfurt, Ireland and other EU regions ([endpoints](https://docs.aws.amazon.com/general/latest/gr/ses.html)), requires a domain whose MX record points at SES, and classic receiving costs $0.10 per 1,000 emails plus $0.09 per 1,000 256 KB chunks ([pricing](https://aws.amazon.com/ses/pricing/)). Receipt rules can store the message in S3 and invoke a Lambda in the same region ([regions](https://docs.aws.amazon.com/ses/latest/dg/regions.html)). Avoid Mail Manager ingress endpoints for this use case (see #2).

## IaC tool comparison

| Tool | Language | How it deploys | Strengths for job-pilot | Weaknesses |
| --- | --- | --- | --- | --- |
| **AWS CDK** (recommended) | TypeScript (also Python, Java, Go, …) | Synthesises CloudFormation templates; CloudFormation deploys with rollback on error ([CDK guide](https://docs.aws.amazon.com/cdk/v2/guide/home.html)) | Same language as the frontend; L2 constructs map one-to-one to real AWS services, so you learn AWS rather than a framework; no state file to host; official AWS tool | AWS-only; CloudFormation deploys can be slow; needs a one-time `cdk bootstrap` per account and region ([bootstrapping](https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping.html)) |
| **SST** | TypeScript (`sst.config.ts`) | Uses Pulumi's engine with Terraform providers bridged through Pulumi ([SST docs](https://sst.dev/docs/)) | Fastest developer experience; high-level components (frontends, functions, cron, …); great live-dev loop | High-level components hide the underlying AWS resources, which works against the learning goal; smaller ecosystem than CDK or Terraform |
| **Terraform / OpenTofu** | HCL | Plan → apply against provider APIs; keeps a **state file** you must store, e.g. in S3 ([OpenTofu intro](https://opentofu.org/docs/intro/)) | Multi-cloud and very widely used in DevOps and platform roles; the explicit plan step is good for learning | A new language (HCL); state backend to set up; more verbose for serverless; Terraform's licence change is why the open-source OpenTofu fork exists |
| **AWS SAM** | YAML (CloudFormation extension) | CloudFormation, plus a CLI for local Lambda testing and `sam sync` ([SAM docs](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html)) | Simple for pure Lambda + API Gateway + DynamoDB; good local testing | YAML only; awkward for CloudFront, Cognito and other non-serverless pieces; SAM's own docs suggest CDK if you prefer a programming language |

**Pick: AWS CDK in TypeScript.** It keeps you in a language you already know, so the effort goes into learning AWS concepts, and its constructs are the real AWS resources. Terraform is the most portable IaC skill; once the CDK stack works, rewriting one small stack in OpenTofu is a good follow-up exercise.

### GitHub Actions deployment with OIDC (no long-lived keys)

1. In IAM, add the GitHub OIDC identity provider: URL `https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com` ([GitHub docs](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws), [AWS IAM docs](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html)). Define this in CDK too, in a small "bootstrap" stack you deploy once by hand.
2. Create a deploy role whose trust policy checks both `aud` and `sub`, so only this repository's `main` branch (or a protected `prod` environment) can assume it.
3. **Gotcha:** repositories created after **15 July 2026** use the **immutable subject claim** format, which includes owner and repo IDs: `repo:owner@<ownerId>/repo@<repoId>:ref:refs/heads/main` ([GitHub docs](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)). `baharArabzade/job-pilot` was created on 5 Dec 2026, so the trust policy must use that format, or role assumption will fail.
4. In the workflow, set `permissions: id-token: write` and use `aws-actions/configure-aws-credentials` with `role-to-assume`. Then run `npx cdk deploy --require-approval never`, and upload the built frontend to S3 (CDK's `BucketDeployment` can do this as part of the deploy).
5. Scope the role to what CDK needs: assuming the CDK bootstrap roles (`cdk-*-deploy-role`, `cdk-*-file-publishing-role`, `cdk-*-image-publishing-role`) is enough, and CloudFormation does the rest.

## Auth options

| Option | How it works | Security | Learning value | Effort |
| --- | --- | --- | --- | --- |
| **Cognito user pool + HTTP API JWT authorizer** (recommended) | Managed login page (Essentials tier); SPA gets tokens via OAuth 2.0 authorization code + PKCE; API Gateway validates the JWT (`iss`, `aud`/`client_id`, `exp`, scopes) before Lambda runs ([JWT authorizer](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html)) | Strong: MFA/passkeys, short-lived tokens; turn **self-sign-up off** so nobody else can register | High: OAuth/OIDC/JWT are standard skills listed in job ads | Medium: a few hours, mostly CDK config plus a small auth library in the SPA |
| **Lambda authorizer with a shared secret** | SPA sends a long secret in a header; a Lambda authorizer compares it to an SSM parameter (authorizer response must arrive within 10 s ([quotas](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html))) | Weak to medium: one static secret stored in the browser; no expiry or MFA | Low-medium | Low |
| **CloudFront Function with HTTP Basic auth** | Edge function checks the `Authorization` header on every request ([CloudFront Functions](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cloudfront-functions.html)) | Weak: the password is embedded in function code; only protects what goes through CloudFront | Low | Lowest; but the browser's Basic-auth prompt is clunky on phones |
| **Lambda function URL with `AWS_IAM` + CloudFront OAC** | Function URL only accepts SigV4-signed requests; CloudFront signs them with origin access control ([docs](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-lambda.html), [function URLs](https://docs.aws.amazon.com/lambda/latest/dg/urls-configuration.html)) | Protects the origin from being called directly, but **does not identify the user**; still needs one of the above. POST/PUT bodies need an `x-amz-content-sha256` header computed by the client | Medium | Medium |

Cognito costs $0 for one user (10,000 MAU free on Lite/Essentials, not limited to 12 months ([pricing](https://aws.amazon.com/cognito/pricing/))) and is the only option that teaches real-world auth, so it is worth the extra setup.

## Sources

AWS pricing and free tier

- AWS Free Tier: https://aws.amazon.com/free/
- AWS Free Tier FAQs: https://aws.amazon.com/free/free-tier-faqs/
- Free Tier in the Billing user guide: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html
- AWS Price List API (Frankfurt offer files for AWSLambda, AmazonApiGateway, AmazonDynamoDB, AmazonECS, AmazonECR, AWSELB): https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSLambda/current/eu-central-1/index.json (swap the service code)
- Lambda pricing: https://aws.amazon.com/lambda/pricing/
- API Gateway pricing: https://aws.amazon.com/api-gateway/pricing/
- DynamoDB on-demand pricing: https://aws.amazon.com/dynamodb/pricing/on-demand/
- CloudFront pricing (flat-rate plans): https://aws.amazon.com/cloudfront/pricing/
- CloudFront flat-rate plan docs: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html
- Amplify pricing: https://aws.amazon.com/amplify/pricing/
- App Runner pricing: https://aws.amazon.com/apprunner/pricing/
- Fargate pricing: https://aws.amazon.com/fargate/pricing/
- Lightsail pricing: https://aws.amazon.com/lightsail/pricing/
- VPC pricing (public IPv4, NAT): https://aws.amazon.com/vpc/pricing/
- Cognito pricing: https://aws.amazon.com/cognito/pricing/
- SES pricing: https://aws.amazon.com/ses/pricing/
- ECR pricing: https://aws.amazon.com/ecr/pricing/
- Systems Manager (Parameter Store) pricing: https://aws.amazon.com/systems-manager/pricing/
- CloudWatch pricing: https://aws.amazon.com/cloudwatch/pricing/
- AWS Budgets pricing: https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/
- Route 53 pricing: https://aws.amazon.com/route53/pricing/

AWS docs

- Lambda quotas: https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html
- Lambda asynchronous invocation: https://docs.aws.amazon.com/lambda/latest/dg/invocation-async.html
- Lambda function URLs: https://docs.aws.amazon.com/lambda/latest/dg/urls-configuration.html
- HTTP API quotas: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html
- HTTP API JWT authorizers: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html
- CloudFront origin settings (timeouts): https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/DownloadDistValuesOrigin.html
- CloudFront OAC for Lambda function URLs: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-lambda.html
- CloudFront Functions: https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cloudfront-functions.html
- App Runner availability: https://docs.aws.amazon.com/apprunner/latest/dg/what-is-apprunner.html
- ECS Express Mode: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html
- SES regions and receiving: https://docs.aws.amazon.com/ses/latest/dg/regions.html
- SES endpoints: https://docs.aws.amazon.com/general/latest/gr/ses.html
- IAM OIDC identity providers: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html

IaC, CI/CD and tooling

- AWS CDK developer guide: https://docs.aws.amazon.com/cdk/v2/guide/home.html
- CDK bootstrapping: https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping.html
- AWS SAM: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html
- SST: https://sst.dev/docs/
- OpenTofu: https://opentofu.org/docs/intro/
- GitHub Actions OIDC in AWS: https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
- @sparticuz/chromium: https://github.com/Sparticuz/chromium#readme
