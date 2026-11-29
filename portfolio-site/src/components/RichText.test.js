import { render, screen } from '@testing-library/react';
import RichText, { parseBlocks } from './RichText';

const html = (text, props) => render(<RichText text={text} {...props} />).container.innerHTML;

test('bold and italic become real emphasis, not asterisks', () => {
  render(<RichText text="**Spain wins** because of the *food*." />);
  expect(screen.getByText('Spain wins').tagName).toBe('STRONG');
  expect(screen.getByText('food').tagName).toBe('EM');
  expect(document.body.textContent).not.toMatch(/\*/);
});

test('bold can hold italics and code', () => {
  const out = html('**the *real* answer is `42`**');
  expect(out).toContain('<strong>the <em>real</em> answer is <code>42</code></strong>');
});

test('stray or spaced asterisks stay as text', () => {
  expect(html('5 * 3 * 2 = 30')).toContain('5 * 3 * 2 = 30');
  expect(html('an unmatched **star')).toContain('an unmatched **star');
  expect(html('snake_case_name stays')).toContain('snake_case_name stays');
});

test('model output can never inject HTML', () => {
  const out = html('<img src=x onerror=alert(1)> **<b>hi</b>**');
  expect(out).not.toContain('<img');
  expect(out).toContain('&lt;img src=x onerror=alert(1)&gt;');
  expect(out).toContain('<strong>&lt;b&gt;hi&lt;/b&gt;</strong>');
});

test('links are kept only for safe addresses', () => {
  render(<RichText text="See [GitHub](https://github.com/x) or [this](javascript:alert(1))." />);
  const link = screen.getByRole('link', { name: 'GitHub' });
  expect(link).toHaveAttribute('href', 'https://github.com/x');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(screen.queryByRole('link', { name: 'this' })).toBeNull();
  expect(document.querySelectorAll('a')).toHaveLength(1);
  expect(document.body.textContent).toContain('or this');
});

test('paragraphs, line breaks, lists and headings', () => {
  const blocks = parseBlocks('## Projects\nHe built:\n- **StackTrack**\n- Oden\n\n1. first\n2. second\n\nLine one\nline two');
  expect(blocks.map((b) => b.type)).toEqual(['heading', 'p', 'list', 'list', 'p']);
  const { container } = render(
    <RichText text={'He built:\n- **StackTrack**\n- Oden\n\nLine one\nline two'} />
  );
  expect(container.querySelectorAll('ul li')).toHaveLength(2);
  expect(container.querySelector('li strong')).toHaveTextContent('StackTrack');
  expect(container.querySelectorAll('br')).toHaveLength(1);
});

test('inline mode renders emphasis without block elements', () => {
  const { container } = render(
    <q>
      <RichText inline text={'**Bold** reason\nover two lines'} />
    </q>
  );
  expect(container.querySelector('q strong')).toHaveTextContent('Bold');
  expect(container.querySelector('p, ul, br')).toBeNull();
  expect(container.textContent).toBe('Bold reason over two lines');
});
