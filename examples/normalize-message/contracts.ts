import type { Step } from '@typicalday/owenflow/step-api';
import { defineArtifact } from '../../src/core/artifact.ts';

export interface MessageInput {
  message: string;
}

export interface NormalizedMessage {
  message: string;
  words: number;
}

export const messageInput = defineArtifact<MessageInput>('message.input', {
  type: 'object',
  properties: { message: { type: 'string', pattern: '\\S', maxLength: 4096 } },
  required: ['message'],
  additionalProperties: false,
});

export const normalizedMessage = defineArtifact<NormalizedMessage>('message.normalized', {
  type: 'object',
  properties: {
    message: { type: 'string', minLength: 1 },
    words: { type: 'integer', minimum: 1 },
  },
  required: ['message', 'words'],
  additionalProperties: false,
});

export const normalizeMessageStep = {
  id: 'normalize-message',
  inputs: { request: messageInput },
  outputs: { result: normalizedMessage },
};

export type NormalizeMessageHandler = Step<
  typeof normalizeMessageStep.inputs,
  typeof normalizeMessageStep.outputs
>['run'];
