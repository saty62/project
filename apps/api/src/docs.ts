import express from 'express';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';
import { z } from 'zod';
import { create, details, count } from './modules/market/schemas.js';

const paths: Record<string, Record<string, unknown>> = {};
function operation(method: string, path: string, summary: string, status = 200, body?: z.ZodType) {
  const parameters = [];
  if (path.includes('{id}'))
    parameters.push({
      name: 'id',
      in: 'path',
      required: true,
      schema: { type: 'string', format: 'uuid' },
    });
  if (path.endsWith('search'))
    for (const name of ['name', 'category', 'venue', 'from', 'to', 'minPrice', 'maxPrice'])
      parameters.push({ name, in: 'query', schema: { type: 'string' } });
  const route = (paths['/api/' + path] ??= {});
  route[method] = {
    summary,
    parameters,
    security: path.startsWith('auth') ? [] : [{ bearer: [] }],
    requestBody: body
      ? {
          required: true,
          content: {
            'application/json': {
              schema: z.toJSONSchema(body, { io: 'input', unrepresentable: 'any' }),
            },
          },
        }
      : undefined,
    responses: {
      [status]: { description: 'Success' },
      default: { description: 'Error with code, message and requestId' },
    },
  };
}
const credentials = z.object({ email: z.email(), password: z.string().min(12) });
operation('post', 'auth/register', 'Create a member account', 201, credentials);
operation(
  'post',
  'auth/login',
  'Get a 30-minute token',
  200,
  credentials.extend({ password: z.string().min(1) }),
);
operation('post', 'events', 'Admin · create event', 201, create);
operation('get', 'events', 'Upcoming events');
operation('get', 'events/search', 'Search by venue, name, category, ISO dates and price');
operation('put', 'events/{id}', 'Admin · replace details', 200, details);
operation('delete', 'events/{id}', 'Admin · archive event', 204);
operation(
  'post',
  'events/{id}/add-seats',
  'Admin · increase inventory',
  200,
  z.object({ seats: count }),
);
operation('post', 'events/{id}/book', 'Reserve tickets', 201, z.object({ tickets: count }));
operation('get', 'bookings/me', 'My bookings');
operation('post', 'bookings/{id}/cancel', 'Cancel my booking before the start');
export const docs = express.Router();
docs.get('/openapi.json', (_req, res) =>
  res.json({
    openapi: '3.1.0',
    info: { title: 'EventVerse', version: '1.0.0' },
    paths,
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  }),
);
docs.use(
  '/swagger',
  express.static(dirname(createRequire(import.meta.url).resolve('swagger-ui-dist/package.json'))),
);
docs.get('/docs', (_req, res) =>
  res.send(`<!doctype html><title>EventVerse API</title>
<link rel="stylesheet" href="/api/swagger/swagger-ui.css"><div id="docs"></div>
<script src="/api/swagger/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({url:'/api/openapi.json',dom_id:'#docs',validatorUrl:null})</script>`),
);
