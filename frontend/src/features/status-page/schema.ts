import { z } from 'zod';

export const statusPageSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title.').max(100, 'Use at most 100 characters.'),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9-]{2,39}$/, 'Use 3 to 40 small letters, numbers or hyphens, and start with a letter or number.'),
  enabled: z.boolean(),
  monitorIds: z.array(z.number())
});

/** A valid first suggestion for the address, made from a name. */
export const toSlug = (name: string): string => {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug.length >= 3 ? slug : `${slug || 'my'}-status`;
};
