import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CatalogProduct } from '@/features/catalog/data';
import { mockHairProfile } from '@/lib/mock-data/profile';
import { buildCandidateGroups } from './plan';
import { rankWithOpenAI } from './ranker';

const shampoo: CatalogProduct = {
  id: 'CW-99011',
  brand: 'Color Wow',
  name: 'Test shampoo',
  type: 'shampoo',
  subtype: 'shampoo',
  sourceUrl: 'https://example.com/shampoo',
  stages: ['cleanse'],
  ingredients: ['Water'],
  frCoverage: [],
};

const profile = { ...mockHairProfile, goal: 'Private text' };
const groups = buildCandidateGroups(profile, [shampoo, { ...shampoo, id: 'CW-99012' }]);
const response = (productId: string) =>
  Response.json({
    status: 'completed',
    output: [
      {
        type: 'message',
        content: [
          {
            type: 'output_text',
            text: JSON.stringify({ picks: [{ stage: 'cleanse', productId, reason: 'role' }] }),
          },
        ],
      },
    ],
  });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('OpenAI recommendation ranking', () => {
  it('uses only retrieved IDs and supported reason codes', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    const fetch = vi.fn().mockResolvedValue(response('CW-99012'));
    vi.stubGlobal('fetch', fetch);

    await expect(rankWithOpenAI(profile, groups)).resolves.toEqual([
      { stage: 'cleanse', productId: 'CW-99012', reason: 'role' },
    ]);
    const options = fetch.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(options.body));
    expect(body.store).toBe(false);
    expect(body.text.format.strict).toBe(true);
    expect(body.input).not.toContain('Private text');
    expect(
      JSON.parse(body.input).candidates[0].options.map(
        ({ productId }: { productId: string }) => productId,
      ),
    ).toEqual(['CW-99011', 'CW-99012']);
  });

  it('falls back for a missing key, invalid model selection and provider outage', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response('UNKNOWN'))
      .mockRejectedValueOnce(new Error('timeout'));
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('OPENAI_API_KEY', '');
    await expect(rankWithOpenAI(profile, groups)).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();

    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    await expect(rankWithOpenAI(profile, groups)).resolves.toBeNull();
    await expect(rankWithOpenAI(profile, groups)).resolves.toBeNull();
  });
});
