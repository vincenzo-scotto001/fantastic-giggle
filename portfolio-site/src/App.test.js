import { render, screen, within, fireEvent } from '@testing-library/react';
import App from './App';
import SiteFooter from './components/SiteFooter';
import { MemoryRouter } from 'react-router-dom';

test('renders the main navigation with every page', () => {
  render(<App />);
  const nav = screen.getByRole('navigation', { name: /main/i });
  for (const name of [/^home$/i, /^cv$/i, /^projects$/i, /^the council$/i, /^contact$/i]) {
    expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
  }
  expect(within(nav).getByRole('link', { name: /^home$/i })).toHaveAttribute('aria-current', 'page');
});

test('the mobile menu button toggles and reports its state', () => {
  render(<App />);
  const toggle = screen.getByRole('button', { name: /menu/i });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('every page ends with a way to follow the work', () => {
  render(<App />);
  const footer = screen.getByRole('contentinfo');
  for (const name of [/linkedin/i, /github/i, /medium/i, /email/i]) {
    expect(within(footer).getAllByRole('link', { name }).length).toBeGreaterThan(0);
  }
});

test('home leads with Vincenzo, CenzGPT and a way into the Council', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: /hi, i.m vincenzo/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /ask cenzgpt/i })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /meet the council of elders/i })).toHaveAttribute('href', '/thecouncil');
});

test('the Contact page does not repeat its links in the footer', () => {
  render(
    <MemoryRouter initialEntries={['/contact']}>
      <SiteFooter />
    </MemoryRouter>
  );
  expect(within(screen.getByRole('contentinfo')).queryByRole('link', { name: /linkedin/i })).toBeNull();
});
