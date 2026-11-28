import { render, screen } from '@testing-library/react';
import App from './App';

// The default Create React App test ("renders learn react link") could never
// pass here, so `npm test` was always red. This checks the real navigation.
test('renders the site navigation, including the Council of Elders link', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: /council of elders/i })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /^cv$/i })).toBeInTheDocument();
});
