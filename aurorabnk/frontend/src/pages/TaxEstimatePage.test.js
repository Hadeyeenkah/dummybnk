import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TaxEstimatePage from './TaxEstimatePage';

afterEach(() => {
  jest.restoreAllMocks();
});

test('shows a clearly identified tax estimate and directs users to official IRS information', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ amount: 125.5, isOfficialIRSBalance: false }),
  });

  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <TaxEstimatePage />
    </MemoryRouter>
  );

  expect(await screen.findByText('125.50')).toBeInTheDocument();
  expect(screen.getByText(/not an official IRS balance/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /visit IRS\.gov/i })).toHaveAttribute('href', 'https://www.irs.gov/your-account');
});

test('clearly shows when no estimate has been set', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ amount: null, isOfficialIRSBalance: false }),
  });

  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <TaxEstimatePage />
    </MemoryRouter>
  );

  expect(await screen.findByText('No estimate has been set.')).toBeInTheDocument();
});
