/**
 * The engine Web Worker. Thin adapter over `handleRequest`; the DOM lib types
 * `self` as Window, so the worker scope is cast explicitly.
 */

import { handleRequest } from './workerCore'
import type { EngineRequest, EngineResponse } from './protocol'

interface WorkerScope {
  onmessage: ((event: MessageEvent<EngineRequest>) => void) | null
  postMessage: (message: EngineResponse) => void
}

const scope = self as unknown as WorkerScope

scope.onmessage = (event) => {
  handleRequest(event.data, (response) => scope.postMessage(response))
}
