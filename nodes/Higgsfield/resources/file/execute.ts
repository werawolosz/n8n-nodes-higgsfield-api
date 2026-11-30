import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { uploadBinary } from '../../shared/upload';

export async function executeFile(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	if (operation === 'upload') {
		const field =
			String(this.getNodeParameter('binaryPropertyName', itemIndex) ?? '').trim() || 'data';
		const uploaded = await uploadBinary.call(this, itemIndex, field);
		return [
			{
				json: {
					publicUrl: uploaded.publicUrl,
					contentType: uploaded.contentType,
					fileName: uploaded.fileName,
				},
			},
		];
	}

	throw new NodeOperationError(this.getNode(), `Unsupported operation '${operation}'`, {
		itemIndex,
	});
}
