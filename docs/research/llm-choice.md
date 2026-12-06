# Which LLM model fits the budget for Match Scores and Cover Letters?

Research for issue #4. Prices checked on 2026-12-06 from official pricing pages; all prices are USD per million tokens (MTok) unless noted.

## Question

job-pilot needs an LLM for two tasks:

1. **Match Score**: rate a **Job** against the user's **Profile** (CV of 1–2 pages plus extras) from 0–100, with a short **Match Reason**. This needs reliable structured (JSON) output.
2. **Cover Letter**: write a letter tailored to one **Job**. Writing quality matters more than price here.

Volume: 20–50 **Jobs** scored and 5–10 **Cover Letters** written per week. The whole project (AWS + LLM) has to stay under €10/month, so the LLM should cost a few euros at most.

## Recommendation

- **Match Score: Claude Haiku 5.5 on Amazon Bedrock.** At $0.10 / $0.50 per MTok it ties OpenAI's GPT-6 Luna as the cheapest current-generation model from the big three vendors ([Anthropic pricing][anthropic-pricing], [OpenAI pricing][openai-pricing]), Anthropic positions it for "classification, extraction, and routing" ([models overview][anthropic-models]), and it supports JSON-schema structured outputs on Bedrock ([Bedrock structured outputs][bedrock-structured]). At the high end of usage it costs about **$0.21/month**.
- **Cover Letter: Claude Sonnet 5.5 on Amazon Bedrock.** Anthropic calls it "the best combination of speed and intelligence" ([models overview][anthropic-models]). At $2 / $10 per MTok it costs about **$1.30/month** for 10 letters a week. Haiku 5.5 would cost about $0.07/month, so run a blind comparison on 3 real **Jobs** before settling on Sonnet. If Haiku's letters are good enough, use one model for both tasks.
- **Total: about $1.50/month at the high end, about $0.75/month at the low end.** That leaves most of the €10 for AWS hosting.
- **Why Bedrock over a direct API:** Bedrock charges the same price for Claude as Anthropic's own API on the global endpoint, so going through AWS costs nothing extra. Authentication uses an IAM role on the Lambda or container, so there is no API key to store or rotate. Usage shows up on the same AWS bill, budget alerts, and CloudWatch, and the Converse API lets you switch models by changing the model ID. Learning IAM is one of the project's goals, so this fits.
- **Fallback if Bedrock causes trouble:** OpenAI's GPT-6 Luna has the same $0.10 / $0.50 price for scoring, and GPT-6.1 Terra ($1 / $5) is a cheaper Cover Letter option ([OpenAI pricing][openai-pricing]). The Gemini free tier costs $0 but has rate limits and terms caveats (see [Privacy notes](#privacy-notes)).

No primary source benchmarks cover-letter writing quality. The Sonnet-over-Haiku choice is based on each vendor's own positioning of its models and should be confirmed with the blind comparison above.

## Cost estimate

### Token assumptions per call

These are estimates, not measurements; replace them with real `usage` numbers from the first API calls. Claude 4.7 and later models use a tokenizer that produces about 30% more tokens for the same text ([Anthropic pricing][anthropic-pricing]), so the numbers below are rounded up to cover that.

| Part | Match Score | Cover Letter |
| --- | --- | --- |
| System prompt + instructions / JSON schema | 500 | 1,000 (includes tone and style notes) |
| **Profile** (CV ~1,000 words + ~300 words of extras) | 2,500 | 2,500 |
| **Job** description (~600–900 words) | 1,500 | 1,500 |
| **Input total** | **4,500** | **5,000** |
| Visible output | ~150 (score + 2–3 sentence Match Reason) | ~550 (~350-word letter) |
| Thinking-token headroom (billed as output) | ~850 | ~1,450 |
| **Output total** | **1,000** | **2,000** |

Current Claude models use adaptive thinking ([models overview][anthropic-models]), and Gemini bills thinking tokens as output ([Gemini pricing][gemini-pricing]). The output column therefore includes a generous allowance for thinking. Setting a low effort level and a `max_tokens` cap for scoring keeps actual costs below these numbers.

### Monthly volume

Using 4.33 weeks per month:

- Low: 20 Jobs × 4.33 = **87 Match Scores**, 5 × 4.33 = **22 Cover Letters**
- High: 50 Jobs × 4.33 = **217 Match Scores**, 10 × 4.33 = **43 Cover Letters**

### Arithmetic (cost = input tokens × input price + output tokens × output price)

**Match Score with Claude Haiku 5.5** ($0.10 / $0.50):

- Per Job: 4,500 × $0.10/1M + 1,000 × $0.50/1M = $0.00045 + $0.00050 = **$0.00095**
- High: 217 × $0.00095 = **$0.206/month**. Low: 87 × $0.00095 = **$0.083/month**

**Cover Letter with Claude Sonnet 5.5** ($2 / $10):

- Per letter: 5,000 × $2/1M + 2,000 × $10/1M = $0.010 + $0.020 = **$0.030**
- High: 43 × $0.030 = **$1.29/month**. Low: 22 × $0.030 = **$0.66/month**

**Recommended total:** high $0.206 + $1.29 ≈ **$1.50/month**; low $0.083 + $0.66 ≈ **$0.74/month**. With Bedrock's EU-regional endpoint instead of global (10% more, see the next table), the high total is about $1.65/month.

The same arithmetic for the alternatives (high volume: 217 scores and 43 letters per month):

| Model (where) | In / Out per MTok | Per Match Score | Scores/month | Per Cover Letter | Letters/month |
| --- | --- | --- | --- | --- | --- |
| Claude Haiku 5.5 (Bedrock global / Anthropic API) | $0.10 / $0.50 | $0.00095 | $0.21 | $0.0015 | $0.07 |
| Claude Haiku 5.5 (Bedrock Frankfurt regional) | $0.11 / $0.55 | $0.00105 | $0.23 | $0.00165 | $0.07 |
| Claude Sonnet 5.5 (Bedrock global / Anthropic API) | $2 / $10 | $0.019 | $4.12 | $0.030 | $1.29 |
| Claude Sonnet 5.5 (Bedrock Frankfurt regional) | $2.20 / $11 | $0.0209 | $4.54 | $0.033 | $1.42 |
| Claude Opus 5.5 (Anthropic API) | $4 / $20 | $0.038 | $8.25 | $0.060 | $2.58 |
| OpenAI GPT-6 Luna | $0.10 / $0.50 | $0.00095 | $0.21 | $0.0015 | $0.07 |
| OpenAI GPT-6.1 Terra | $1 / $5 | $0.0095 | $2.06 | $0.015 | $0.65 |
| Gemini 3.5 Flash-Lite (paid) | $0.30 / $2.50 | $0.00385 | $0.84 | $0.0065 | $0.28 |
| Gemini 3.8 Flash (paid, from 2027-01-01) | $1.50 / $7.50 | $0.01425 | $3.09 | $0.0225 | $0.97 |
| Gemini 3.8 Flash / 4 Hydrogen (free tier) | $0 | $0 | $0 | $0 | $0 |
| Amazon Nova 2 Lite (Bedrock Frankfurt global) | $0.39 / $3.27 | $0.00502 | $1.09 | $0.0085 | $0.37 |
| gpt-oss-120b (Bedrock Frankfurt) | $0.20 / $0.79 | $0.00169 | $0.37 | $0.0026 | $0.11 |

Takeaways:

- Sonnet-class models are fine for ~43 Cover Letters but too expensive for 217 Match Scores ($4+ per month for scoring alone).
- The batch APIs from Anthropic, OpenAI, and Bedrock are 50% off ([Anthropic pricing][anthropic-pricing], [OpenAI pricing][openai-pricing], [Bedrock pricing][bedrock-pricing]). That would halve the already small scoring cost if Match Scores run as a nightly job instead of on demand. It isn't needed to meet the budget.
- Even Opus 5.5 for Cover Letters (≈ $2.80 total) fits the budget if Sonnet's letters disappoint.

## Models compared

Prices are standard (non-batch) per MTok as of 2026-12-06.

| Provider / model | Input / Output | Structured output | Free tier | Notes |
| --- | --- | --- | --- | --- |
| **Anthropic Claude Haiku 5.5** | $0.10 / $0.50 (up to 100k-token prompts) | JSON schema via `output_config.format` ([docs][anthropic-structured]) | No | Positioned for "classification, extraction, and routing"; 1M context ([models][anthropic-models]) |
| **Anthropic Claude Sonnet 5.5** | $2 / $10 | Same | No | "Best combination of speed and intelligence" ([models][anthropic-models]) |
| Anthropic Claude Opus 5.5 | $4 / $20 | Same | No | Anthropic's default recommendation for most workloads ([models][anthropic-models]) |
| Claude via **Bedrock** (Frankfurt) | Haiku 5.5 $0.10 / $0.50 global, $0.11 / $0.55 regional; Sonnet 5.5 $2 / $10 global, $2.20 / $11 regional ([AWS Price List API][aws-pricelist-fm]) | JSON schema via Converse `outputConfig.textFormat` or `output_config.format` ([docs][bedrock-structured]) | Possibly through new-account AWS credits (unverified, see Open questions) | Regional endpoints cost 10% more than global ([Anthropic pricing][anthropic-pricing]) |
| OpenAI GPT-6 Luna | $0.10 / $0.50 | Strict `json_schema` Structured Outputs ([docs][openai-structured]) | No | Cheapest model in the GPT-6 lineup; older gpt-5-nano is $0.05 / $0.40 ([pricing][openai-pricing]) |
| OpenAI GPT-6.1 Terra | $1 / $5 | Same | No | Mid-tier option for Cover Letters |
| Google Gemini 3.5 Flash-Lite | $0.30 / $2.50 | JSON Schema subset ([docs][gemini-structured]) | Yes | "Cost-efficient … high-volume" ([pricing][gemini-pricing]) |
| Google Gemini 3.8 Flash | $0.75 / $3.75 until 2026-12-31, then $1.50 / $7.50 | Same | Yes | The price doubles on 2027-01-01 ([pricing][gemini-pricing]) |
| Google Gemini 4 Hydrogen | $1.50 / $7.50 | Same | Yes | ([pricing][gemini-pricing]) |
| Amazon Nova 2 Lite (Bedrock) | $0.39 / $3.27 global Frankfurt ([AWS Price List API][aws-pricelist]) | Bedrock structured outputs | No | Costs more than Haiku 5.5 on Bedrock, so there is no reason to choose it |
| OpenAI gpt-oss-120b (Bedrock) | $0.20 / $0.79 Frankfurt ([AWS Price List API][aws-pricelist]) | `response_format` on Bedrock ([docs][bedrock-structured]) | No | An open-weight model; cheap, but has no clear advantage over Haiku 5.5 |

### Bedrock vs direct provider API: what you learn

| | Bedrock | Direct API (Anthropic, OpenAI, Gemini) |
| --- | --- | --- |
| Authentication | IAM role attached to the Lambda/ECS task; requests are signed with SigV4, so there is no secret to store | API key in Secrets Manager or SSM; you handle rotation and risk of leaks |
| Billing | Same AWS bill; AWS Budgets alerts cover LLM spend as well | A separate account with a prepaid or credit-card balance |
| Model switching | Converse API is the same for every Bedrock model; switching is a change of model ID ([structured outputs doc][bedrock-structured]) | Each vendor has its own SDK and request format |
| Price for Claude | The same as Anthropic direct on the global endpoint ([Anthropic pricing][anthropic-pricing]) | — |
| Learning value | IAM policies, least-privilege `bedrock:InvokeModel`, CloudWatch metrics; all transferable AWS skills | Teaches vendor SDKs and secret handling; less AWS-specific |

## Privacy notes

The **Profile** includes the user's CV, which is personal data.

- **Bedrock:** "your content is not used to improve the base models and is not shared with any model providers" ([Bedrock FAQ][bedrock-faq]). Model providers have no access to Bedrock's model-deployment accounts, "so they don't have access to Amazon Bedrock logs or to customer prompts and completions" ([Bedrock data protection][bedrock-data-protection]). Retention can be set to `none` (zero data retention) per Region ([Bedrock data retention][bedrock-retention]). Only the Claude Fable 5.x models require `aws_review`, which keeps data for up to 30 days; Haiku 5.5 and Sonnet 5.5 don't require it ([same page][bedrock-retention]). **Recommendation: set `data_retention_mode: none` in the Region you use.**
- **Anthropic API:** inputs and outputs from commercial products aren't used for training by default ([Anthropic privacy][anthropic-training]). They are deleted within 30 days, except where the Usage Policy or the law requires longer retention ([Anthropic retention][anthropic-retention]).
- **OpenAI API:** since March 2023, API data isn't used for training unless you opt in. Abuse-monitoring logs, which can include prompts, are kept for up to 30 days. Zero Data Retention requires approval from OpenAI ([OpenAI your data][openai-data]).
- **Gemini API:** on the free ("Unpaid") tier, Google uses content to improve its products and human reviewers may read it ([Gemini API terms][gemini-terms]). However, the terms also say that users in the EEA, Switzerland, or the UK get the paid-tier data terms on all services, free quota included. Those terms mean no training, and logs are kept only for abuse detection ([same terms][gemini-terms]). The same terms also say "You may use only Paid Services when making API Clients available to users in the European Economic Area". It isn't clear whether a personal tool used only by its author counts, which is a risk for relying on the free tier from the Netherlands.

## Open questions

- Do new-account AWS credits (up to $200 over 6 months, [AWS Free Tier][aws-free]) cover Claude on Bedrock? Claude is billed as AWS Marketplace usage ([AWS Price List API][aws-pricelist-fm]).
- Bedrock global vs EU-regional endpoint: is 10% more worth it to keep CV data routed within the EU?
- Are Haiku 5.5's Cover Letters good enough to use one model for both tasks? This could be a small prototype ticket: a blind comparison on 3 real Jobs.
- Should Match Scores run on demand or as a nightly batch job? Batch is 50% off, but the user waits longer for results.

## Sources

- [anthropic-pricing]: https://platform.claude.com/docs/en/about-claude/pricing
- [anthropic-models]: https://platform.claude.com/docs/en/about-claude/models/overview
- [anthropic-structured]: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- [anthropic-training]: https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training
- [anthropic-retention]: https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data
- [openai-pricing]: https://platform.openai.com/docs/pricing
- [openai-structured]: https://platform.openai.com/docs/guides/structured-outputs
- [openai-data]: https://platform.openai.com/docs/guides/your-data
- [gemini-pricing]: https://ai.google.dev/gemini-api/docs/pricing
- [gemini-structured]: https://ai.google.dev/gemini-api/docs/structured-output
- [gemini-terms]: https://ai.google.dev/gemini-api/terms
- [bedrock-pricing]: https://aws.amazon.com/bedrock/pricing/
- [aws-pricelist]: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/eu-central-1/index.json (AWS Price List API; Nova, gpt-oss, Mistral in Frankfurt)
- [aws-pricelist-fm]: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/eu-central-1/index.json (AWS Price List API; Claude on Bedrock in Frankfurt, billed through AWS Marketplace)
- [bedrock-structured]: https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html
- [bedrock-faq]: https://aws.amazon.com/bedrock/faqs/
- [bedrock-data-protection]: https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html
- [bedrock-retention]: https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
- [aws-free]: https://aws.amazon.com/free/

[anthropic-pricing]: https://platform.claude.com/docs/en/about-claude/pricing
[anthropic-models]: https://platform.claude.com/docs/en/about-claude/models/overview
[anthropic-structured]: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
[anthropic-training]: https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training
[anthropic-retention]: https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data
[openai-pricing]: https://platform.openai.com/docs/pricing
[openai-structured]: https://platform.openai.com/docs/guides/structured-outputs
[openai-data]: https://platform.openai.com/docs/guides/your-data
[gemini-pricing]: https://ai.google.dev/gemini-api/docs/pricing
[gemini-structured]: https://ai.google.dev/gemini-api/docs/structured-output
[gemini-terms]: https://ai.google.dev/gemini-api/terms
[bedrock-pricing]: https://aws.amazon.com/bedrock/pricing/
[aws-pricelist]: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/eu-central-1/index.json
[aws-pricelist-fm]: https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrockFoundationModels/current/eu-central-1/index.json
[bedrock-structured]: https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html
[bedrock-faq]: https://aws.amazon.com/bedrock/faqs/
[bedrock-data-protection]: https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html
[bedrock-retention]: https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html
[aws-free]: https://aws.amazon.com/free/
