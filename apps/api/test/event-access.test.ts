import request from 'supertest';
import { expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const eventPath = '/api/events/234ddf0a-51be-427f-b7ac-22df6290f6b9';
const details = {
  eventCode: 'JAZZ-01',
  name: 'Friday Night Jazz',
  venue: 'Riverside Hall',
  category: 'concert',
  startsAt: new Date(Date.now() + 86_400_000).toISOString(),
  ticketPrice: '25.00',
};

const routes = [
  { method: 'post', path: '/api/events', body: { ...details, seatsAvailable: 80 } },
  { method: 'get', path: '/api/events' },
  { method: 'get', path: '/api/events/search?category=concert' },
  { method: 'put', path: eventPath, body: details },
  { method: 'delete', path: eventPath },
  { method: 'post', path: `${eventPath}/add-seats`, body: { seats: 10 } },
] as const;

it.each(routes)('$method $path rejects requests without a bearer token', async (route) => {
  const call = request(createApp())[route.method](route.path);
  if ('body' in route) call.send(route.body);
  const response = await call;

  expect(response.status).toBe(401);
  expect(response.type).toBe('application/json');
  expect(response.body).toStrictEqual({
    error: {
      code: 'UNAUTHENTICATED',
      message: expect.stringMatching(/\S/),
      requestId: expect.stringMatching(/\S/),
    },
  });
});
