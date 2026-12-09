import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Research explainers. One Markdown file per language; `key` pairs the German and English versions.
// Every figure in a post must come from a listed source (or be marked as our own calculation from one).
const research = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/research' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    lang: z.enum(['de', 'en']),
    key: z.string(),
    slug: z.string(),
    published: z.coerce.date(),
    programme: z.enum(['energy', 'mars', 'extraterrestrial']),
    sources: z.array(z.object({ label: z.string(), url: z.string().url() })).min(1),
  }),
});

export const collections = { research };
