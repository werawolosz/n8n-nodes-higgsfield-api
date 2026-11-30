import type { IDataObject, IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

import { estimateCost, priceOf } from '../../shared/generate';
import { buildModelBody, resolveMediaInputs, unsupportedRoles } from '../../shared/media';
import type { HiggsfieldModel, MediaRole, Task } from '../../shared/models';
import {
	docsUrl,
	findModel,
	MEDIA_ROLE_LABELS,
	MEDIA_ROLE_NOUNS,
	modelsForTask,
	TASK_LABELS,
} from '../../shared/models';
import { normalizeModelId, splitList } from '../../shared/utils';

function describeModel(model: HiggsfieldModel): IDataObject {
	const mediaInputs: IDataObject = {};
	for (const [role, field] of Object.entries(model.media)) {
		mediaInputs[MEDIA_ROLE_LABELS[role as keyof typeof MEDIA_ROLE_LABELS]] = field;
	}
	return {
		name: model.name,
		modelId: model.value,
		family: model.family,
		tasks: model.tasks.map((task) => TASK_LABELS[task]),
		mediaInputs,
		audioSwitch: model.audio ?? null,
		notes: model.notes,
		docsUrl: docsUrl(model),
	};
}

/** Media every model of a task needs; without it each estimate fails the same way. */
const REQUIRED_MEDIA: Partial<Record<Task, MediaRole[]>> = {
	imageToVideo: ['startImage'],
	motionControl: ['startImage', 'sourceVideo'],
};

async function compareCosts(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const task = this.getNodeParameter('task', itemIndex) as string;
	const options = this.getNodeParameter('options', itemIndex, {}) as IDataObject;
	const includeFailed = options.includeFailed !== false;

	let models: HiggsfieldModel[];
	const onlyIds = splitList(options.modelIds);
	if (onlyIds.length > 0) {
		models = onlyIds.map((raw) => {
			const id = normalizeModelId.call(this, raw, itemIndex);
			return (
				findModel(id) ?? {
					name: id,
					value: id,
					family: '',
					tasks: [],
					media: {},
					notes: '',
					docs: '',
				}
			);
		});
	} else {
		models = modelsForTask(task);
	}

	// Files are uploaded once and reused for every estimate.
	const entries = await resolveMediaInputs.call(this, itemIndex);

	// Without the main input every model of the task fails the same way: say so once.
	const required = REQUIRED_MEDIA[task as Task] ?? [];
	const hasCustom = entries.some((entry) => entry.role === 'custom');
	const missingRequired = required.filter((role) => !entries.some((entry) => entry.role === role));
	if (onlyIds.length === 0 && !hasCustom && missingRequired.length > 0) {
		throw new NodeOperationError(
			this.getNode(),
			`${TASK_LABELS[task as Task]} models need ${missingRequired.map((role) => MEDIA_ROLE_NOUNS[role]).join(' and ')}`,
			{
				itemIndex,
				description: `Add it in Media Inputs (Attach As: ${missingRequired.map((role) => MEDIA_ROLE_LABELS[role]).join(', ')}), using the same file you plan to generate with. Prices depend on it.`,
			},
		);
	}

	const priced: IDataObject[] = [];
	const other: IDataObject[] = [];
	for (const model of models) {
		const known = findModel(model.value);
		const missing = known ? unsupportedRoles(entries, known) : [];
		if (missing.length > 0) {
			other.push({
				model: model.value,
				name: model.name,
				usd: null,
				skipped: `Does not take ${missing.map((role) => MEDIA_ROLE_LABELS[role]).join(', ')}`,
			});
			continue;
		}
		try {
			const body = buildModelBody.call(this, itemIndex, entries, known);
			const estimate = await estimateCost.call(this, itemIndex, model.value, body);
			const price = priceOf(estimate);
			if (price === undefined) {
				other.push({
					model: model.value,
					name: model.name,
					usd: null,
					skipped: 'Higgsfield gave only a rate, not a price',
					pricingDescription: estimate.pricingDescription ?? null,
				});
				continue;
			}
			priced.push({
				model: model.value,
				name: model.name,
				usd: price,
				credits: estimate.credits ?? null,
				...(estimate.usd === undefined
					? { priceIsExact: false, pricingDescription: estimate.pricingDescription ?? null }
					: {}),
				...(known ? { notes: known.notes, docsUrl: docsUrl(known) } : {}),
			});
		} catch (error) {
			if (!(error instanceof NodeApiError) && !(error instanceof NodeOperationError)) {
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex });
			}
			// 401 and 403 hit every model the same way: stop instead of listing them all.
			if (error instanceof NodeApiError && ['401', '403'].includes(String(error.httpCode))) {
				const stop: NodeApiError = error;
				throw stop;
			}
			other.push({
				model: model.value,
				name: model.name,
				usd: null,
				error: error.message,
				details: error.description ?? null,
			});
		}
	}

	priced.sort((a, b) => (a.usd as number) - (b.usd as number));
	const results = priced.map((row, index) => ({ rank: index + 1, ...row }));
	const all = includeFailed ? [...results, ...other] : results;
	if (all.length === 0) {
		throw new NodeOperationError(this.getNode(), 'No model could be priced for these inputs', {
			itemIndex,
			description: other
				.map((row) => `${String(row.name)}: ${String(row.skipped ?? row.error)}`)
				.join('\n'),
		});
	}
	return all.map((row) => ({
		json: { task: TASK_LABELS[task as keyof typeof TASK_LABELS] ?? task, ...row },
	}));
}

export async function executeModel(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	if (operation === 'getMany') {
		const task = this.getNodeParameter('task', itemIndex) as string;
		const search = String(this.getNodeParameter('search', itemIndex, '') ?? '')
			.trim()
			.toLowerCase();
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		let models = modelsForTask(task).filter(
			(model) =>
				!search ||
				model.name.toLowerCase().includes(search) ||
				model.family.toLowerCase().includes(search) ||
				model.value.includes(search),
		);
		if (!returnAll) models = models.slice(0, this.getNodeParameter('limit', itemIndex) as number);
		return models.map((model) => ({ json: describeModel(model) }));
	}

	if (operation === 'compareCosts') {
		return await compareCosts.call(this, itemIndex);
	}

	throw new NodeOperationError(this.getNode(), `Unsupported operation '${operation}'`, {
		itemIndex,
	});
}
