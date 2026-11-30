import type { IDataObject, IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { higgsfieldApiRequest } from '../../shared/transport';
import { isObject, toNumber } from '../../shared/utils';

const PAGE_LIMIT = 100;
const MAX_DAYS = 31;

function toIsoUtc(
	this: IExecuteFunctions,
	value: unknown,
	label: string,
	itemIndex: number,
): string {
	const text = String(value ?? '').trim();
	// Without a time zone, read the date as UTC so the period does not depend on the server.
	const withZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(text) || !text.includes('T') ? text : `${text}Z`;
	const date = new Date(withZone);
	if (!text || Number.isNaN(date.getTime())) {
		throw new NodeOperationError(this.getNode(), `'${label}' is not a valid date`, {
			itemIndex,
			description: `Got "${text}"`,
		});
	}
	return date.toISOString();
}

export async function executeUsage(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	if (operation !== 'get') {
		throw new NodeOperationError(this.getNode(), `Unsupported operation '${operation}'`, {
			itemIndex,
		});
	}

	const start = toIsoUtc.call(this, this.getNodeParameter('start', itemIndex), 'Start', itemIndex);
	const end = toIsoUtc.call(this, this.getNodeParameter('end', itemIndex), 'End', itemIndex);
	const span = (new Date(end).getTime() - new Date(start).getTime()) / 86_400_000;
	if (span <= 0) {
		throw new NodeOperationError(this.getNode(), "'End' must be after 'Start'", { itemIndex });
	}
	if (span > MAX_DAYS) {
		throw new NodeOperationError(this.getNode(), `The period is longer than ${MAX_DAYS} days`, {
			itemIndex,
			description: 'Split it into several requests, e.g. one per month.',
		});
	}

	const options = this.getNodeParameter('options', itemIndex, {}) as IDataObject;
	const qs: IDataObject = {
		start,
		end,
		timeframe: this.getNodeParameter('timeframe', itemIndex) as string,
		limit: PAGE_LIMIT,
	};
	if (options.boundToTimeframe === true) qs.bound_to_timeframe = true;
	const model = String(options.model ?? '').trim();
	if (model) qs.model = model;
	if (options.perApiKey === true) qs.expand = 'auth_method';

	const rows: INodeExecutionData[] = [];
	for (let page = 1; ; page++) {
		const response = (await higgsfieldApiRequest.call(this, 'GET', '/models/usage', undefined, {
			itemIndex,
			retry: true,
			qs: { ...qs, page },
			messages: {
				403: 'This API key cannot read usage. The usage endpoint may need an Enterprise account or an admin role',
				422: 'Higgsfield did not accept the usage period or filters',
			},
		})) as IDataObject;
		const series = Array.isArray(response.time_series) ? response.time_series : [];
		for (const bucket of series) {
			if (!isObject(bucket)) continue;
			const results = Array.isArray(bucket.results) ? bucket.results : [];
			for (const result of results) {
				if (isObject(result)) rows.push({ json: { bucket: bucket.bucket ?? null, ...result } });
			}
		}
		const total = toNumber(response.total);
		if (series.length < PAGE_LIMIT || total === undefined || page * PAGE_LIMIT >= total) break;
	}
	return rows;
}
