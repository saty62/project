import { z } from 'zod';
export const maxSeats = 2147483647;
const text = (max = 200) => z.string().trim().min(1).max(max);
const amount = z
  .string()
  .regex(/^\d{1,10}(\.\d{1,2})?$/, 'Enter a non-negative price with up to two decimal places.');
const instant = z.iso.datetime({ offset: true }).transform((v) => new Date(v));
export const details = z.strictObject({
  eventCode: text(64).toUpperCase(),
  name: text(),
  venue: text(),
  category: text(80),
  startsAt: instant,
  ticketPrice: amount,
});
export const create = details.extend({ seatsAvailable: z.int().min(0).max(maxSeats) });
export const count = z.int().positive().max(maxSeats);
export const filters = z
  .strictObject({
    name: text().optional(),
    venue: text().optional(),
    category: text(80).optional(),
    from: instant.optional(),
    to: instant.optional(),
    minPrice: amount.optional(),
    maxPrice: amount.optional(),
  })
  .refine((v) => !v.from || !v.to || v.from < v.to, 'End date must follow start.')
  .refine(
    (v) => !v.minPrice || !v.maxPrice || Number(v.minPrice) <= Number(v.maxPrice),
    'Check the price range.',
  );
export type Filters = z.infer<typeof filters>;
export type Details = z.infer<typeof details>;
export type Creation = z.infer<typeof create>;
