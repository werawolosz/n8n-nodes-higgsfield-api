import type { INodeProperties } from 'n8n-workflow';

import {
	commonSettingsField,
	mediaInputsField,
	parametersField,
	promptField,
	taskField,
} from '../../shared/fields';

const show = (operation: string[]) => ({
	show: { resource: ['model'], operation },
});

export const modelOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['model'] } },
		options: [
			{
				name: 'Compare Costs',
				value: 'compareCosts',
				action: 'Compare model costs',
				description:
					'Price the same job on every model for a task, cheapest first. Uses free estimates; nothing is generated.',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many models',
				description:
					'Retrieve a list of models with their tasks, media inputs and main options, to pick the right one',
			},
		],
		default: 'getMany',
	},
];

const compare = show(['compareCosts']);

export const modelFields: INodeProperties[] = [
	// Get Many
	taskField(show(['getMany']), true),
	{
		displayName: 'Search',
		name: 'search',
		type: 'string',
		default: '',
		placeholder: 'e.g. kling',
		description: 'Only models whose name, family or ID contains this text',
		displayOptions: show(['getMany']),
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: true,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: show(['getMany']),
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['model'], operation: ['getMany'], returnAll: [false] } },
	},

	// Compare Costs
	taskField(compare, false),
	promptField(compare, false, 'e.g. A cat surfing a wave at sunset'),
	mediaInputsField(compare),
	commonSettingsField(compare),
	parametersField(compare),
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: compare,
		options: [
			{
				displayName: 'Include Skipped and Failed',
				name: 'includeFailed',
				type: 'boolean',
				default: true,
				description:
					'Whether to also return models that cannot take these inputs or whose estimate failed, with the reason (after the priced ones)',
			},
			{
				displayName: 'Only These Model IDs',
				name: 'modelIds',
				type: 'string',
				default: '',
				placeholder:
					'e.g. kling-video/v3.0/pro/image-to-video, bytedance/seedance-2.5/image-to-video',
				description: 'Comma-separated model IDs to compare instead of every model for the task',
			},
		],
	},
];
