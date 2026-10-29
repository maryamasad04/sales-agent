import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import App from './App';

describe('App Shell', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          status: 'ok',
          app: 'SALES AGENT',
          version: '1.0.0',
          items: [],
        }),
      })
    ));
  });

  it('renders the product name SALES AGENT in title and brand bar', async () => {
    render(<App />);

    expect(screen.getByText('SALES AGENT', { selector: '.brand-title' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/SALES AGENT/i);

    // Wait for async fetch to finish cleanly
    await waitFor(() => {
      expect(screen.getByText(/Connected \(SALES AGENT v1.0.0\)/i)).toBeInTheDocument();
    });
  });

  it('renders the architectural foundation cards', async () => {
    render(<App />);

    expect(screen.getByText('Clean Foundation')).toBeInTheDocument();
    expect(screen.getByText('PostgreSQL + Prisma')).toBeInTheDocument();
    expect(screen.getByText('Automated Testing')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Connected \(SALES AGENT v1.0.0\)/i)).toBeInTheDocument();
    });
  });

  it('displays the foundation status badge', async () => {
    render(<App />);

    expect(screen.getByTestId('status-badge')).toHaveTextContent('Foundation Ready');

    await waitFor(() => {
      expect(screen.getByText(/Connected \(SALES AGENT v1.0.0\)/i)).toBeInTheDocument();
    });
  });

  it('renders the Commission Matrix navigation tab and switches to the matrix view', async () => {
    render(<App />);

    const matrixTabBtn = screen.getByRole('button', { name: /Commission Matrix/i });
    expect(matrixTabBtn).toBeInTheDocument();

    fireEvent.click(matrixTabBtn);

    await waitFor(() => {
      expect(screen.getByTestId('commission-matrix-section')).toBeInTheDocument();
      expect(screen.getByText(/Documented Unresolved Configuration/i)).toBeInTheDocument();
      expect(screen.getByText(/Configured Commission Slabs/i)).toBeInTheDocument();
      expect(screen.getByText(/Interactive Slab Lookup & Boundary Tester/i)).toBeInTheDocument();
    });
  });

  it('renders the Sales Invoices navigation tab and switches to the invoices view', async () => {
    render(<App />);

    const invoicesTabBtn = screen.getByRole('button', { name: /Sales Invoices/i });
    expect(invoicesTabBtn).toBeInTheDocument();

    fireEvent.click(invoicesTabBtn);

    await waitFor(() => {
      expect(screen.getByTestId('sales-invoices-section')).toBeInTheDocument();
      expect(screen.getByText(/Sales Invoice Workflow/i)).toBeInTheDocument();
      expect(screen.getByText(/Create Sales Invoice/i)).toBeInTheDocument();
      expect(screen.getByText(/Saved Sales Invoices/i)).toBeInTheDocument();
      expect(screen.getByText(/Invoice Line Items/i)).toBeInTheDocument();
      expect(screen.getByText(/Subtotal \(Before Tax\) — Commission Basis/i)).toBeInTheDocument();
    });
  });
});

