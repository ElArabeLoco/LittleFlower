import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const upsertExchangeRate = vi.fn();
vi.mock('@/application/useExchangeRateMutations', () => ({
  useExchangeRateMutations: () => ({ upsertExchangeRate }),
}));
vi.mock('@/shared/hooks/useNumberFormat', () => ({
  useNumberFormat: () => ({ formatNumber: (n: number) => String(n) }),
}));

import { I18nProvider } from '@/shared/i18n/I18nContext';
import { TrmSection } from './TrmSection';

const january = {
  id: 'rate-jan', household_id: 'hh-1', from_currency: 'USD', to_currency: 'COP',
  month: '2027-01', rate: 4_000, source: 'manual',
};

function renderSection(month: string) {
  render(
    <I18nProvider>
      <TrmSection month={month} householdId="hh-1" userId="u-1" exchangeRate={january} />
    </I18nProvider>,
  );
}

function save(value: string) {
  fireEvent.click(screen.getByText('Editar'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value } });
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
}

describe('TrmSection', () => {
  beforeEach(() => {
    localStorage.setItem('lf:language', 'es');
    upsertExchangeRate.mockReset().mockResolvedValue('id');
  });

  it('says which month an inherited rate comes from', () => {
    renderSection('2027-06');
    expect(screen.getByText('Usa la TRM de enero')).toBeTruthy();
  });

  it('saving over an inherited rate creates a rate for this month, leaving the source alone', async () => {
    renderSection('2027-06');
    save('4200');
    await waitFor(() => expect(upsertExchangeRate).toHaveBeenCalledWith(
      expect.objectContaining({ id: undefined, month: '2027-06', rate: 4_200 }),
    ));
  });

  it("editing the month's own rate updates that record and shows no inherited label", async () => {
    renderSection('2027-01');
    expect(screen.queryByText(/Usa la TRM de/)).toBeNull();
    save('4100');
    await waitFor(() => expect(upsertExchangeRate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'rate-jan', month: '2027-01', rate: 4_100 }),
    ));
  });
});
