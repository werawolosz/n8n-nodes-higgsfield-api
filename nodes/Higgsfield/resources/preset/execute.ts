import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { higgsfieldApiRequest } from '../../shared/transport';
import { isObject } from '../../shared/utils';

/** Preset and style catalogs (docs, 2026-11-19). */
export const PRESET_ENDPOINTS: Record<string, string> = {
	restyle: '/models/higgsfield/genjutsu/restyle/v1.0/presets',
	marketing: '/marketing-studio/image/presets',
	soul2: '/v1/text2image/soul-styles/v2',
	soul: '/v1/text2image/soul-styles',
};

/** The docs show `{ items }` for Restyle and only field lists elsewhere, so accept common envelopes. */
export function extractPresets(response: unknown): IDataObject[] {
	const list = Array.isArray(response)
		? response
		: isObject(response)
			? (response.items ?? response.presets ?? response.styles ?? response.data)
			: undefined;
	if (!Array.isArray(list)) return [];
	return list.filter(
		(entry): entry is IDataObject =>
			isObject(entry) && (typeof entry.id === 'string' || typeof entry.id === 'number'),
	);
}

export async function fetchPresets(
	this: IExecuteFunctions | ILoadOptionsFunctions,
	catalog: string,
	itemIndex?: number,
): Promise<IDataObject[]> {
	const endpoint = PRESET_ENDPOINTS[catalog];
	const response = await higgsfieldApiRequest.call(this, 'GET', endpoint, undefined, {
		itemIndex,
		retry: true,
		messages: {
			404: 'This preset catalog was not found or the model is not available to this account',
		},
	});
	return extractPresets(response);
}

export async function executePreset(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	if (operation === 'getMany') {
		const catalog = this.getNodeParameter('catalog', itemIndex) as string;
		const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
		let presets = await fetchPresets.call(this, catalog, itemIndex);
		if (!returnAll) presets = presets.slice(0, this.getNodeParameter('limit', itemIndex) as number);
		return presets.map((preset) => ({ json: { catalog, ...preset } }));
	}
	throw new NodeOperationError(this.getNode(), `Unsupported operation '${operation}'`, {
		itemIndex,
	});
}
