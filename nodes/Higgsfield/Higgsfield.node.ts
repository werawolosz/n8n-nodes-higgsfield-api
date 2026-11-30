import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	searchMarketingPresets,
	searchModels,
	searchRestylePresets,
	searchSoulIds,
	searchSoulStyles,
} from './methods/listSearch';
import { fileFields, fileOperations } from './resources/file/description';
import { executeFile } from './resources/file/execute';
import { generationFields, generationOperations } from './resources/generation/description';
import { executeGeneration } from './resources/generation/execute';
import { modelFields, modelOperations } from './resources/model/description';
import { executeModel } from './resources/model/execute';
import { presetFields, presetOperations } from './resources/preset/description';
import { executePreset } from './resources/preset/execute';
import { soulIdFields, soulIdOperations } from './resources/soulId/description';
import { executeSoulId } from './resources/soulId/execute';
import { studioFields, studioOperations } from './resources/studio/description';
import { executeStudio } from './resources/studio/execute';
import { usageFields, usageOperations } from './resources/usage/description';
import { executeUsage } from './resources/usage/execute';

type Executor = (
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
) => Promise<INodeExecutionData[]>;

const EXECUTORS: Record<string, Executor> = {
	file: executeFile,
	generation: executeGeneration,
	model: executeModel,
	preset: executePreset,
	soulId: executeSoulId,
	studio: executeStudio,
	usage: executeUsage,
};

export class Higgsfield implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Higgsfield',
		name: 'higgsfield',
		icon: {
			light: 'file:../../icons/higgsfield.svg',
			dark: 'file:../../icons/higgsfield.dark.svg',
		},
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Generate images and video with 80+ Higgsfield models and Studios, compare model costs, train Soul IDs and upload files',
		defaults: { name: 'Higgsfield' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'higgsfieldPlatformApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'File', value: 'file' },
					{ name: 'Generation', value: 'generation' },
					{ name: 'Model', value: 'model' },
					{ name: 'Preset', value: 'preset' },
					{ name: 'Soul ID', value: 'soulId' },
					{ name: 'Studio', value: 'studio' },
					{ name: 'Usage', value: 'usage' },
				],
				default: 'generation',
			},
			...generationOperations,
			...generationFields,
			...studioOperations,
			...studioFields,
			...modelOperations,
			...modelFields,
			...soulIdOperations,
			...soulIdFields,
			...presetOperations,
			...presetFields,
			...usageOperations,
			...usageFields,
			...fileOperations,
			...fileFields,
		],
	};

	methods = {
		listSearch: {
			searchMarketingPresets,
			searchModels,
			searchRestylePresets,
			searchSoulIds,
			searchSoulStyles,
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			const resource = this.getNodeParameter('resource', itemIndex) as string;
			const operation = this.getNodeParameter('operation', itemIndex) as string;
			try {
				const executor = EXECUTORS[resource];
				if (!executor) {
					throw new NodeOperationError(this.getNode(), `Unsupported resource '${resource}'`, {
						itemIndex,
					});
				}
				const results = await executor.call(this, operation, itemIndex);
				for (const result of results) {
					returnData.push({ ...result, pairedItem: { item: itemIndex } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					const json: IDataObject = { error: (error as Error).message };
					const context = (error as { context?: IDataObject }).context;
					if (context?.requestId) json.requestId = context.requestId;
					returnData.push({ json, pairedItem: { item: itemIndex } });
					continue;
				}
				// Errors from this node are already NodeApiError / NodeOperationError; wrap anything else.
				const nodeError =
					error instanceof NodeApiError || error instanceof NodeOperationError
						? error
						: new NodeOperationError(this.getNode(), error as Error, { itemIndex });
				throw nodeError;
			}
		}

		return [returnData];
	}
}
