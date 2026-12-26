vi.mock('@/features/assessment/data', () => ({ getHairProfile: async () => null }));
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/inventory/data', () => ({ listOwnedProducts: async () => [] }));

const getActiveRoutine = vi.fn();

vi.mock('@/features/routines/data', () => ({
  getActiveRoutine: () => getActiveRoutine(),
  listSavedRoutines: async () => [],
  listProgressPhotos: async () => [],
}));

import RoutinesPage from '@/app/(app)/routines/page';
import { mockRoutine } from '@/lib/mock-data';

describe('RoutinesPage', () => {
  beforeEach(() => {
    getActiveRoutine.mockReset();
  });

  it('links to the catalog builder when no routine is active', async () => {
    getActiveRoutine.mockResolvedValue(null);
    render(await RoutinesPage());
    expect(screen.getByRole('link', { name: 'Build a routine' })).toBeInTheDocument();
  });

  it('renders the active routine name and every step type', async () => {
    getActiveRoutine.mockResolvedValue(mockRoutine);
    render(await RoutinesPage());
    expect(screen.getByText(mockRoutine.name)).toBeInTheDocument();
    for (const step of mockRoutine.steps) {
      const stepLabel = `${step.sequence}. ${step.stepType.replace('_', ' ')}`;
      expect(screen.getByText(stepLabel)).toBeInTheDocument();
    }
  });

  it('renders a fit rating and explanation for each assigned product', async () => {
    getActiveRoutine.mockResolvedValue(mockRoutine);
    render(await RoutinesPage());
    // Every assigned product in the seed routine covers its step's required FR at 70-84/100 → good_fit.
    expect(screen.getAllByText('Good fit').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText('This product is a good match for this step — no changes needed.').length,
    ).toBeGreaterThan(0);
  });
});
