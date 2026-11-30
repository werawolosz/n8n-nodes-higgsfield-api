import type { INodeProperties } from 'n8n-workflow';

const get = { show: { resource: ['usage'], operation: ['get'] } };

export const usageOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['usage'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get usage',
				description:
					'Retrieve completed generations and their estimated cost in USD, by time period and model',
			},
		],
		default: 'get',
	},
];

export const usageFields: INodeProperties[] = [
	{
		displayName:
			'Usage comes from the Higgsfield usage endpoint, documented in the Enterprise section. If your key gets "Forbidden", ask Higgsfield whether your account has access.',
		name: 'usageNotice',
		type: 'notice',
		default: '',
		displayOptions: get,
	},
	{
		displayName: 'Start',
		name: 'start',
		type: 'dateTime',
		required: true,
		default: '',
		description:
			'Start of the period (UTC when no time zone is given). At most 31 days before End.',
		displayOptions: get,
	},
	{
		displayName: 'End',
		name: 'end',
		type: 'dateTime',
		required: true,
		default: '',
		description: 'End of the period (UTC when no time zone is given)',
		displayOptions: get,
	},
	{
		displayName: 'Group By',
		name: 'timeframe',
		type: 'options',
		options: [
			{ name: 'Day', value: 'day' },
			{ name: 'Hour', value: 'hour' },
			{ name: 'Month', value: 'month' },
			{ name: 'Week', value: 'week' },
		],
		default: 'day',
		displayOptions: get,
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: get,
		options: [
			{
				displayName: 'Bound to Timeframe',
				name: 'boundToTimeframe',
				type: 'boolean',
				default: false,
				description: 'Whether to align the period to whole days, weeks or months',
			},
			{
				displayName: 'Model',
				name: 'model',
				type: 'string',
				default: '',
				placeholder: 'e.g. kling-video/v3.0/pro/image-to-video',
				description: 'Only this model',
			},
			{
				displayName: 'Per API Key',
				name: 'perApiKey',
				type: 'boolean',
				default: false,
				description: 'Whether to split the results by API key',
			},
		],
	},
];
