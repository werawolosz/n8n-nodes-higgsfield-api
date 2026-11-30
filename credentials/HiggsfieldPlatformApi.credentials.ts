import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class HiggsfieldPlatformApi implements ICredentialType {
	name = 'higgsfieldPlatformApi';

	displayName = 'Higgsfield API';

	icon: Icon = {
		light: 'file:../icons/higgsfield.svg',
		dark: 'file:../icons/higgsfield.dark.svg',
	};

	documentationUrl = 'https://github.com/werawolosz/n8n-nodes-higgsfield-api#credentials';

	properties: INodeProperties[] = [
		{
			displayName:
				'Create an API key in the Higgsfield Console (console.higgsfield.ai) and copy the full value it shows right away: key ID and secret joined by a colon. The name in the key list is not the key. Lost the value? Create a new key. The API has its own prepaid balance, separate from a higgsfield.ai plan.',
			name: 'notice',
			type: 'notice',
			default: '',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'e.g. key-id:key-secret',
			description:
				'The full value the Console shows when you create a key: key ID and secret joined by a colon. If you have them as two separate values, join them with a colon.',
		},
		{
			displayName: 'Webhook Signing Secret',
			name: 'webhookSigningSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			placeholder: 'e.g. whsec_...',
			description:
				'Only for the Higgsfield Trigger. Reveal it in Console → Settings (organization admins only). With it, the trigger accepts only deliveries signed by Higgsfield.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Key {{$credentials.apiKey.trim()}}',
			},
		},
	};

	// Free, read-only call: lists at most one Soul ID.
	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.higgsfield.ai',
			url: '/v1/custom-references/list',
			qs: { page: 1, page_size: 1 },
		},
		rules: [
			{
				type: 'responseCode',
				properties: {
					value: 401,
					message:
						'Higgsfield did not accept the key. Paste the full key-id:key-secret value from the Console, including the colon.',
				},
			},
		],
	};
}
