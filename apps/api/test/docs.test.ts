import request from 'supertest';
import { it, expect } from 'vitest';
import { createApp } from '../src/app.js';

it('documents all 11 operations and serves local Swagger assets', async () => {
  const api = request(createApp());
  const spec = await api.get('/api/openapi.json').expect(200);
  expect(Object.values(spec.body.paths as Record<string, object>).flatMap(p => Object.keys(p))).toHaveLength(11);
  await api.get('/api/docs').expect(200, /SwaggerUIBundle/);
  await api.get('/api/swagger/swagger-ui.css').expect(200);
});
