import type { AiConfig } from '../config.ts'
import { BedrockModel } from './bedrock-model.ts'
import { FakeModel } from './fake-model.ts'
import type { LanguageModel } from './model.ts'

/** Bedrock only when it is switched on in config; otherwise the free fake model. */
export function createCoverLetterModel(config: AiConfig): LanguageModel {
  if (config.provider !== 'bedrock') return new FakeModel()
  return new BedrockModel({ modelId: config.coverLetterModel, region: config.region })
}
