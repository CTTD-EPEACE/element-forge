/**
 * Message protocol between the UI thread and the engine Web Worker.
 *
 * Requests carry a correlation `id`; every response repeats it so the client
 * can route streams and results. Messages are plain JSON.
 */

import type { CombinationFilter } from './generator'
import type { EngineEvaluation } from './evaluate'
import type { ElementMix } from './mix'
import type { EngineOptions } from './types'

export interface EvaluateRequest {
  type: 'evaluate'
  id: string
  mix: ElementMix
  options?: EngineOptions
}

export interface GenerateRequest {
  type: 'generate'
  id: string
  pool: string[]
  seed?: number
  filter?: CombinationFilter
  /** Stop after this many mixes. The generator itself is unbounded. */
  limit: number
}

export type EngineRequest = EvaluateRequest | GenerateRequest

export interface ResultResponse {
  type: 'result'
  id: string
  evaluation: EngineEvaluation
}

export interface MixesResponse {
  type: 'mixes'
  id: string
  mixes: ElementMix[]
}

export interface ProgressResponse {
  type: 'progress'
  id: string
  /** Mixes emitted so far for this request. */
  count: number
}

export interface DoneResponse {
  type: 'done'
  id: string
}

export interface ErrorResponse {
  type: 'error'
  id: string
  message: string
}

export type EngineResponse =
  | ResultResponse
  | MixesResponse
  | ProgressResponse
  | DoneResponse
  | ErrorResponse
