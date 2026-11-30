import type { IDataObject, IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import {
	buildOutputItem,
	estimateCost,
	getStatus,
	priceOf,
	submitGeneration,
	waitForGeneration,
} from '../../shared/generate';
import { buildModelBody, resolveMediaInputs } from '../../shared/media';
import type { Task } from '../../shared/models';
import {
	findModel,
	SOUL_2_MODEL_ID,
	SOUL_MODEL_BY_VERSION,
	TASK_LABELS,
} from '../../shared/models';
import { higgsfieldApiRequest } from '../../shared/transport';
import { assertUuid, normalizeModelId, toNumber } from '../../shared/utils';
import { getSoulId } from '../soulId/execute';

async function buildSoulImageInput(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<IDataObject> {
	const prompt = String(this.getNodeParameter('prompt', itemIndex, '') ?? '').trim();
	if (!prompt) {
		throw new NodeOperationError(this.getNode(), "'Prompt' is empty", { itemIndex });
	}

	const body: IDataObject = {
		prompt,
		aspect_ratio: this.getNodeParameter('aspectRatio', itemIndex) as string,
		resolution: this.getNodeParameter('resolution', itemIndex) as string,
		batch_size: Number(this.getNodeParameter('batchSize', itemIndex)),
	};
	const additional = this.getNodeParameter('additionalFields', itemIndex, {}) as IDataObject;

	const soulIdValue = String(
		this.getNodeParameter('soulId', itemIndex, '', { extractValue: true }) ?? '',
	).trim();
	if (soulIdValue) {
		const soulId = assertUuid.call(this, soulIdValue, 'Soul ID', itemIndex);
		// Free check, so a wrong Soul ID fails before anything is charged.
		const reference = await getSoulId.call(this, itemIndex, soulId);
		if (reference.status !== 'completed') {
			throw new NodeOperationError(
				this.getNode(),
				`Soul ID '${String(reference.name ?? soulId)}' is not ready (status: ${String(reference.status)})`,
				{
					itemIndex,
					description:
						'Wait until training is completed. Use Soul ID → Get with Wait for Training.',
				},
			);
		}
		if (reference.model_version !== undefined && reference.model_version !== 'v2') {
			const version = String(reference.model_version);
			throw new NodeOperationError(
				this.getNode(),
				`Soul ID '${String(reference.name ?? soulId)}' was trained for '${version}', not Soul 2`,
				{
					itemIndex,
					description: `Use Generation → Generate with model ${SOUL_MODEL_BY_VERSION[version] ?? 'that matches the version'} and put {"custom_reference_id": "${soulId}"} in Parameters (JSON).`,
				},
			);
		}
		const strength = toNumber(additional.soulIdStrength) ?? 1;
		if (!(strength > 0 && strength <= 1)) {
			throw new NodeOperationError(
				this.getNode(),
				"'Soul ID Strength' must be more than 0 and at most 1",
				{ itemIndex },
			);
		}
		body.custom_reference_id = soulId;
		body.custom_reference_strength = strength;
	}

	const styleValue = String(
		this.getNodeParameter('style', itemIndex, '', { extractValue: true }) ?? '',
	).trim();
	if (styleValue) {
		body.style_id = assertUuid.call(this, styleValue, 'Style', itemIndex);
	}

	const seed = toNumber(additional.seed);
	if (seed !== undefined) {
		if (!Number.isInteger(seed) || seed < 1 || seed > 1_000_000) {
			throw new NodeOperationError(
				this.getNode(),
				"'Seed' must be a whole number from 1 to 1,000,000",
				{ itemIndex },
			);
		}
		body.seed = seed;
	}
	body.enhance_prompt = additional.enhancePrompt === true;
	return body;
}

async function anyModelRequest(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<{ modelId: string; body: IDataObject }> {
	const modelId = normalizeModelId.call(
		this,
		this.getNodeParameter('model', itemIndex, '', { extractValue: true }),
		itemIndex,
	);
	const model = findModel(modelId);
	const task = String(this.getNodeParameter('task', itemIndex, 'all') ?? 'all');
	if (model && task !== 'all' && task in TASK_LABELS && !model.tasks.includes(task as Task)) {
		throw new NodeOperationError(
			this.getNode(),
			`${model.name} is not a ${TASK_LABELS[task as Task]} model`,
			{
				itemIndex,
				description: `Pick the model again: the list shows only models for the chosen Task. Or set Task to 'All Models'. This model does: ${model.tasks.map((t) => TASK_LABELS[t]).join(', ')}.`,
			},
		);
	}
	const entries = await resolveMediaInputs.call(this, itemIndex);
	const body = buildModelBody.call(this, itemIndex, entries, model);
	return { modelId, body };
}

export async function executeGeneration(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	switch (operation) {
		case 'generate': {
			const { modelId, body } = await anyModelRequest.call(this, itemIndex);
			return await submitGeneration.call(this, itemIndex, modelId, body);
		}

		case 'generateSoulImage': {
			const body = await buildSoulImageInput.call(this, itemIndex);
			return await submitGeneration.call(this, itemIndex, SOUL_2_MODEL_ID, body);
		}

		case 'estimate': {
			const { modelId, body } = await anyModelRequest.call(this, itemIndex);
			const estimate = await estimateCost.call(this, itemIndex, modelId, body);
			const json: IDataObject = {
				model: modelId,
				usd: priceOf(estimate) ?? null,
				credits: estimate.credits ?? null,
			};
			if (estimate.usd === undefined) {
				json.priceIsExact = false;
				json.pricingDescription = estimate.pricingDescription ?? null;
			}
			json.raw = estimate.raw;
			return [{ json }];
		}

		case 'get': {
			const requestId = assertUuid.call(
				this,
				this.getNodeParameter('requestId', itemIndex),
				'Request ID',
				itemIndex,
			);
			const waitForResult = this.getNodeParameter('waitForResult', itemIndex, false) as boolean;
			const options = this.getNodeParameter('options', itemIndex, {}) as IDataObject;
			if (!waitForResult) {
				const result = await getStatus.call(this, itemIndex, requestId);
				return [await buildOutputItem.call(this, itemIndex, result, {}, options)];
			}
			const { result, timedOut } = await waitForGeneration.call(
				this,
				itemIndex,
				requestId,
				options,
			);
			if (timedOut) return [{ json: { ...result, waitTimedOut: true } }];
			return [await buildOutputItem.call(this, itemIndex, result, {}, options)];
		}

		case 'cancel': {
			const requestId = assertUuid.call(
				this,
				this.getNodeParameter('requestId', itemIndex),
				'Request ID',
				itemIndex,
			);
			await higgsfieldApiRequest.call(this, 'POST', `/requests/${requestId}/cancel`, undefined, {
				itemIndex,
				requestId,
				messages: {
					400: 'The generation has already started and can no longer be canceled',
					404: `No generation with request ID '${requestId}' on this account`,
				},
			});
			return [{ json: { requestId, canceled: true } }];
		}

		case 'delete': {
			const requestId = assertUuid.call(
				this,
				this.getNodeParameter('requestId', itemIndex),
				'Request ID',
				itemIndex,
			);
			await higgsfieldApiRequest.call(this, 'DELETE', `/requests/${requestId}`, undefined, {
				itemIndex,
				requestId,
				retry: true,
				messages: {
					404: `No generation with request ID '${requestId}' on this account`,
					409: 'The generation is still queued or in progress. Cancel it or wait until it finishes',
					503: 'Deleting is temporarily unavailable. Try again later',
				},
			});
			return [{ json: { requestId, deleted: true } }];
		}
	}

	throw new NodeOperationError(this.getNode(), `Unsupported operation '${operation}'`, {
		itemIndex,
	});
}
