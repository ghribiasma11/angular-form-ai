import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 3000);
const API_BASE_URL = normalizeBaseUrl(process.env.API_BASE_URL ?? 'https://openrouter.ai');
const API_KEY = process.env.OPENAI_API_KEY ?? process.env.OPENROUTER_API_KEY;
const MODEL =
  process.env.OPENAI_MODEL ??
  (API_BASE_URL.includes('openrouter.ai') ? 'google/gemini-2.5-flash:free' : 'gpt-5.4-nano');
const FREE_MODEL = 'google/gemma-4-31b-it:free';
const OPENROUTER_SITE_URL = process.env.OPENROUTER_SITE_URL;
const OPENROUTER_APP_NAME = process.env.OPENROUTER_APP_NAME;

const FIELD_TYPES = ['text', 'number', 'email', 'select', 'checkbox'];

const FORM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: { type: 'string' },
    description: { type: 'string' },
    submitLabel: { type: 'string' },
    fields: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          type: { type: 'string', enum: FIELD_TYPES },
          name: { type: 'string' },
          label: { type: 'string' },
          placeholder: { type: 'string' },
          required: { type: 'boolean' },
          options: {
            type: 'array',
            items: { type: 'string' }
          }
        },
        required: ['type', 'name', 'label', 'required']
      }
    }
  },
  required: ['title', 'description', 'submitLabel', 'fields']
};

const jsonHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
};

createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, jsonHeaders);
    response.end();
    return;
  }

  if (request.url === '/health') {
    response.writeHead(200, jsonHeaders);
    response.end(JSON.stringify({ ok: true }));
    return;
  }

  if (request.url === '/api/generate-form' && request.method === 'POST') {
    await handleJsonRequest(request, response);
    return;
  }

  response.writeHead(404, jsonHeaders);
  response.end(JSON.stringify({ error: 'Not found' }));
}).listen(PORT, () => {
  console.log(`Form generator server running on http://localhost:${PORT}`);
});

async function handleJsonRequest(request, response) {
  try {
    const prompt = await readPrompt(request);
    const spec = await generateFormSpec(prompt);
    response.writeHead(200, jsonHeaders);
    response.end(JSON.stringify(spec));
  } catch (error) {
    sendError(response, error);
  }
}

async function readPrompt(request) {
  if (!API_KEY) {
    throw new Error('API key missing. Set OPENAI_API_KEY or OPENROUTER_API_KEY in .env');
  }

  const body = await readJson(request);
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';

  if (!prompt) {
    throw new Error('prompt is required');
  }

  return prompt;
}

async function generateFormSpec(prompt) {
  const model = resolveModel();
  const requestBody = {
    model,
    messages: [
      {
        role: 'system',
        content: 'You design premium Angular form experiences. Return ONLY JSON matching the schema.'
      },
      {
        role: 'user',
        content: buildPrompt(prompt)
      }
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'generated_form',
        strict: true,
        schema: FORM_SCHEMA
      }
    }
  };

  const primaryResponse = await fetch(buildChatUrl(model), {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(requestBody)
  });

  const primaryData = await primaryResponse.json();

  if (!primaryResponse.ok) {
    const message = primaryData?.error?.message ?? 'API request failed';
    if (shouldFallbackToFreeModel(message, model)) {
      const fallbackBody = { ...requestBody, model: FREE_MODEL };
      const fallbackResponse = await fetch(buildChatUrl(FREE_MODEL), {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(fallbackBody)
      });

      const fallbackData = await fallbackResponse.json();
      if (!fallbackResponse.ok) {
        throw new Error(fallbackData?.error?.message ?? message);
      }

      return parseGeneratedForm(fallbackData);
    }

    throw new Error(message);
  }

  return parseGeneratedForm(primaryData);
}

function buildPrompt(prompt) {
  return [
    'Create a premium Angular-ready form spec.',
    'Use 3 to 7 fields max.',
    'Prefer realistic field names for the user request.',
    'Allowed field types: text, number, email, select, checkbox.',
    'If you include select fields, provide 3 to 5 options.',
    'The title should be short and product-like.',
    'The description should explain the form in one sentence.',
    'The submit label should be short and action-oriented.',
    `User request: ${prompt}`
  ].join('\n');
}

function renderCode(form) {
  const fields = form.fields
    .map((field) => {
      const lines = [
        `    type: '${field.type}'`,
        `    name: '${escapeSingleQuotes(field.name)}'`,
        `    label: '${escapeSingleQuotes(field.label)}'`,
        `    required: ${field.required}`
      ];

      if (field.placeholder) {
        lines.push(`    placeholder: '${escapeSingleQuotes(field.placeholder)}'`);
      }

      if (Array.isArray(field.options) && field.options.length > 0) {
        lines.push(
          `    options: [${field.options
            .map((option) => `'${escapeSingleQuotes(option)}'`)
            .join(', ')}]`
        );
      }

      return `  {\n${lines.join(',\n')}\n  }`;
    })
    .join(',\n');

  return `import { FormFieldConfig } from './models/form.model';

export const generatedForm = {
  title: '${escapeSingleQuotes(form.title)}',
  description: '${escapeSingleQuotes(form.description)}',
  submitLabel: '${escapeSingleQuotes(form.submitLabel)}',
  fields: [
${fields}
  ] satisfies FormFieldConfig[]
};`;
}

function parseGeneratedForm(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    throw new Error('Invalid model response');
  }

  const parsed = JSON.parse(content);

  return {
    ...parsed,
    code: renderCode(parsed)
  };
}

function buildChatUrl(model) {
  if (API_BASE_URL.includes('openrouter.ai')) {
    return `${API_BASE_URL}/api/v1/chat/completions`;
  }

  return `${API_BASE_URL}/chat/completions`;
}

function buildHeaders() {
  const headers = {
    Authorization: `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  };

  if (API_BASE_URL.includes('openrouter.ai')) {
    if (OPENROUTER_SITE_URL) {
      headers['HTTP-Referer'] = OPENROUTER_SITE_URL;
    }

    if (OPENROUTER_APP_NAME) {
      headers['X-Title'] = OPENROUTER_APP_NAME;
    }
  }

  return headers;
}

function normalizeBaseUrl(baseUrl) {
  return baseUrl.replace(/\/$/, '');
}

function resolveModel() {
  if (!API_BASE_URL.includes('openrouter.ai')) {
    return MODEL;
  }

  if (
    MODEL === 'openrouter/free' ||
    MODEL === 'google/gemini-2.5-flash:free' ||
    MODEL === ''
  ) {
    return FREE_MODEL;
  }

  return MODEL;
}

function shouldFallbackToFreeModel(message, model) {
  return (
    API_BASE_URL.includes('openrouter.ai') &&
    model !== FREE_MODEL &&
    typeof message === 'string' &&
    message.toLowerCase().includes('unavailable for free')
  );
}

function sendError(response, error) {
  response.writeHead(500, jsonHeaders);
  response.end(
    JSON.stringify({
      error: 'Unexpected server error',
      details: error instanceof Error ? error.message : String(error)
    })
  );
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    request.on('data', (chunk) => {
      chunks.push(chunk);
    });

    request.on('end', () => {
      try {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        resolve(rawBody ? JSON.parse(rawBody) : {});
      } catch (error) {
        reject(error);
      }
    });

    request.on('error', reject);
  });
}

function escapeSingleQuotes(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}
