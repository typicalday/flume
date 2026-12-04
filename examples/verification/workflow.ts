import { compileWorkflow, defineArtifact, defineStep } from '../../src/core/index.ts';

export type Orientation = 'portrait' | 'landscape' | 'square';
export interface Dimensions {
  readonly width: number;
  readonly height: number;
}
export interface ResizePlan extends Dimensions {
  readonly orientation: Orientation;
}

type PlanDimensions = (source: Dimensions, maxEdge: number) => ResizePlan;

const dimension = { type: 'integer', minimum: 1 };
const orientation = { enum: ['portrait', 'landscape', 'square'] };
const sourceImage = defineArtifact<Dimensions>('source-image', {
  type: 'object',
  properties: { width: dimension, height: dimension },
  required: ['width', 'height'],
  additionalProperties: false,
});
const uploadId = defineArtifact<string>('upload-id', { type: 'string', minLength: 1 });
const preview = defineArtifact<string>('preview-description', { type: 'string', minLength: 1 });
const receipt = defineArtifact<string>('upload-receipt', { type: 'string', minLength: 1 });

export function fitWithin(source: Dimensions, maxEdge: number): ResizePlan {
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  if (source.width < source.height) return { width: Math.min(width, height - 1), height, orientation: 'portrait' };
  if (source.width > source.height) return { width, height: Math.min(height, width - 1), orientation: 'landscape' };
  return { width, height, orientation: 'square' };
}

export function buildImageWorkflow(maxEdge: number, fit: PlanDimensions = fitWithin) {
  if (!Number.isSafeInteger(maxEdge) || maxEdge < 2) throw new TypeError('Maximum edge must be an integer of at least 2');
  const boundedDimension = { ...dimension, maximum: maxEdge };
  const resizePlan = defineArtifact<ResizePlan>('resize-plan', {
    type: 'object',
    properties: { width: boundedDimension, height: boundedDimension, orientation },
    required: ['width', 'height', 'orientation'],
    additionalProperties: false,
  });

  const resize = defineStep({
    id: 'resize',
    inputs: { image: sourceImage },
    outputs: { plan: resizePlan },
    run: ({ inputs }) => ({ plan: fit(inputs.image, maxEdge) }),
  });
  const describePreview = defineStep({
    id: 'describe-preview',
    inputs: { resize: resizePlan },
    outputs: { description: preview },
    run: ({ inputs }) => ({
      description: `${inputs.resize.orientation} preview (${inputs.resize.width} × ${inputs.resize.height})`,
    }),
  });
  const issueReceipt = defineStep({
    id: 'issue-receipt',
    inputs: { uploadId },
    outputs: { receipt },
    run: ({ inputs }) => ({ receipt: `accepted:${inputs.uploadId}` }),
  });
  return compileWorkflow({
    inputs: { sourceImage, uploadId },
    steps: [resize, describePreview, issueReceipt],
    outputs: { resizePlan, preview, receipt },
  });
}

export function rotateByMistake(source: Dimensions, maxEdge: number): ResizePlan {
  const fitted = fitWithin(source, maxEdge);
  let orientation = fitted.orientation;
  if (fitted.orientation === 'portrait') orientation = 'landscape';
  if (fitted.orientation === 'landscape') orientation = 'portrait';
  return {
    width: fitted.height,
    height: fitted.width,
    orientation,
  };
}
