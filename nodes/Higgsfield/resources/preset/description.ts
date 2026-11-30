import type { INodeProperties } from 'n8n-workflow';

const getMany = { show: { resource: ['preset'], operation: ['getMany'] } };

export const presetOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['preset'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many presets',
				description:
					'Retrieve a list of styles or presets for Soul, Marketing Studio or Genjutsu Restyle',
			},
		],
		default: 'getMany',
	},
];

export const presetFields: INodeProperties[] = [
	{
		displayName: 'Catalog',
		name: 'catalog',
		type: 'options',
		options: [
			{
				name: 'Genjutsu Restyle Presets',
				value: 'restyle',
				description: 'Styles for Studio → Restyle Video',
			},
			{
				name: 'Marketing Studio Presets',
				value: 'marketing',
				description: 'Presets for Studio → Generate Marketing Image',
			},
			{
				name: 'Soul 2 Styles',
				value: 'soul2',
				description: 'Styles for Generation → Generate Soul Image',
			},
			{
				name: 'Soul Styles',
				value: 'soul',
				description: 'Styles for the Soul (v1) model',
			},
		],
		default: 'soul2',
		displayOptions: getMany,
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: getMany,
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['preset'], operation: ['getMany'], returnAll: [false] } },
	},
];
