import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { collectOutputUrls } from '../Higgsfield/shared/output';
import { isObject } from '../Higgsfield/shared/utils';
import { verifySignature } from './signature';

/** The parts of n8n's request and response objects this node uses. */
interface RawBodyRequest {
	rawBody?: Buffer;
	readRawBody?: () => Promise<void>;
}
interface JsonResponse {
	status(code: number): JsonResponse;
	json(body: unknown): unknown;
}

export class HiggsfieldTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Higgsfield Trigger',
		name: 'higgsfieldTrigger',
		icon: {
			light: 'file:../../icons/higgsfield.svg',
			dark: 'file:../../icons/higgsfield.dark.svg',
		},
		group: ['trigger'],
		version: 1,
		subtitle: '={{"On: " + $parameter["events"].join(", ")}}',
		description: 'Starts the workflow when a Higgsfield generation finishes',
		defaults: { name: 'Higgsfield Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'higgsfieldPlatformApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					"Higgsfield sends a result here only for generations that name this URL. Copy the Production URL above into Options → Webhook URL of the Higgsfield node (or send it as 'hf_webhook' from any other app), then activate this workflow. Higgsfield calls only HTTPS addresses, so a local n8n on localhost cannot receive it.",
				name: 'setupNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				options: [
					{
						name: 'Completed',
						value: 'completed',
						description: 'The generation finished and its files are ready',
					},
					{
						name: 'Failed',
						value: 'failed',
						description: 'The generation failed (not charged)',
					},
					{
						name: 'NSFW',
						value: 'nsfw',
						description: 'Moderation blocked the result (not charged)',
					},
				],
				default: ['completed', 'failed', 'nsfw'],
				description: 'Which results start the workflow. Others are acknowledged and ignored.',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Allow Unsigned Deliveries',
						name: 'allowUnsigned',
						type: 'boolean',
						default: false,
						description:
							'Whether to accept deliveries without a signature even though the credential has a Webhook Signing Secret. Deliveries with a wrong signature are always refused.',
					},
				],
			},
		],
	};

	webhookMethods = {
		default: {
			// Higgsfield has no API to register webhooks: the URL travels with each
			// generation (hf_webhook), so there is nothing to check, create or delete.
			async checkExists(this: IHookFunctions): Promise<boolean> {
				return true;
			},
			async create(this: IHookFunctions): Promise<boolean> {
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const headers = this.getHeaderData() as IDataObject;
		const header = (name: string): string | undefined => {
			const value = headers[name];
			if (Array.isArray(value)) return value.length ? String(value[0]) : undefined;
			return value === undefined || value === null ? undefined : String(value);
		};
		const webhookId = header('webhook-id');
		const signature = header('webhook-signature');

		const credentials = await this.getCredentials('higgsfieldPlatformApi');
		const secret = String(credentials.webhookSigningSecret ?? '').trim();
		const options = this.getNodeParameter('options', {}) as IDataObject;

		let verified = false;
		if (secret && (signature || options.allowUnsigned !== true)) {
			const request = this.getRequestObject() as unknown as RawBodyRequest;
			if (!request.rawBody && typeof request.readRawBody === 'function') {
				await request.readRawBody();
			}
			const rawBody = request.rawBody ?? Buffer.from(JSON.stringify(this.getBodyData()));
			const check = verifySignature(
				secret,
				webhookId,
				header('webhook-timestamp'),
				signature,
				rawBody,
			);
			if (!check.valid) {
				// 4xx is not retried by Higgsfield, so a forged or stale delivery stops here.
				const response = this.getResponseObject() as unknown as JsonResponse;
				response
					.status(401)
					.json({ error: 'Invalid Higgsfield webhook signature', reason: check.reason });
				return { noWebhookResponse: true };
			}
			verified = true;
		}

		const body = this.getBodyData();
		const status = String(body.status ?? '');
		const events = this.getNodeParameter('events', []) as string[];
		if (events.length > 0 && !events.includes(status)) {
			return { webhookResponse: { received: true, ignored: true } };
		}

		const payload = isObject(body.payload) ? body.payload : {};
		return {
			workflowData: [
				[
					{
						json: {
							request_id: body.request_id ?? null,
							status,
							error: body.error ?? null,
							expires_at: body.expires_at ?? null,
							...payload,
							outputUrls: status === 'completed' ? collectOutputUrls(payload) : [],
							webhookId: webhookId ?? null,
							verified,
						},
					},
				],
			],
		};
	}
}
