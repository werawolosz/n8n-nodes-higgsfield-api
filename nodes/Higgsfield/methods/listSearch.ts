import type {
	IDataObject,
	ILoadOptionsFunctions,
	INodeListSearchItems,
	INodeListSearchResult,
} from 'n8n-workflow';

import { docsUrl, mediaSummary, modelsForTask } from '../shared/models';
import { higgsfieldApiRequest } from '../shared/transport';
import { isObject } from '../shared/utils';
import { fetchPresets } from '../resources/preset/execute';

const MAX_SOUL_ID_PAGES = 10;
const SOUL_ID_PAGE_SIZE = 20;

function matches(filter: string | undefined, ...values: unknown[]): boolean {
	if (!filter) return true;
	const needle = filter.toLowerCase();
	return values.some((value) =>
		String(value ?? '')
			.toLowerCase()
			.includes(needle),
	);
}

/** Catalog models for the Task chosen in the node ("All Models" when not set). */
export async function searchModels(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	let task = 'all';
	try {
		task = String(this.getCurrentNodeParameter('task') ?? 'all');
	} catch {
		// Older n8n versions: show every model.
	}
	const results: INodeListSearchItems[] = modelsForTask(task)
		.filter((model) => matches(filter, model.name, model.value, model.family, model.notes))
		.map((model) => ({
			name: model.name,
			value: model.value,
			description: model.notes ? `${mediaSummary(model)} · ${model.notes}` : mediaSummary(model),
			url: docsUrl(model),
		}));
	return { results };
}

/** Soul IDs ready for Soul 2: status completed and (when the API returns it) model_version v2. */
export async function searchSoulIds(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const results: INodeListSearchItems[] = [];
	for (let page = 1; page <= MAX_SOUL_ID_PAGES; page++) {
		const response = (await higgsfieldApiRequest.call(
			this,
			'GET',
			'/v1/custom-references/list',
			undefined,
			{ qs: { page, page_size: SOUL_ID_PAGE_SIZE }, retry: true },
		)) as IDataObject;
		const items = Array.isArray(response.items) ? response.items : [];
		for (const reference of items) {
			if (!isObject(reference) || typeof reference.id !== 'string') continue;
			if (reference.status !== 'completed') continue;
			if (reference.model_version !== undefined && reference.model_version !== 'v2') continue;
			const name =
				typeof reference.name === 'string' && reference.name ? reference.name : reference.id;
			if (!matches(filter, name, reference.id)) continue;
			results.push({ name, value: reference.id });
		}
		const totalPages = Number(response.total_pages);
		if (!Number.isFinite(totalPages) || page >= totalPages) break;
	}
	return { results };
}

async function searchCatalog(
	this: ILoadOptionsFunctions,
	catalog: string,
	filter?: string,
): Promise<INodeListSearchResult> {
	const presets = await fetchPresets.call(this, catalog);
	const results: INodeListSearchItems[] = presets
		.filter((preset) => matches(filter, preset.name, preset.description, preset.id))
		.map((preset) => ({
			name: String(preset.name ?? preset.id),
			value: String(preset.id),
			...(typeof preset.preview_url === 'string' ? { url: preset.preview_url } : {}),
		}));
	return { results };
}

export async function searchSoulStyles(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	return await searchCatalog.call(this, 'soul2', filter);
}

export async function searchMarketingPresets(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	return await searchCatalog.call(this, 'marketing', filter);
}

export async function searchRestylePresets(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	return await searchCatalog.call(this, 'restyle', filter);
}
