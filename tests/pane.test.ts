import { expect, it } from 'vitest';
import { initialPaneState } from '../src/lib/pane';

it('starts open on a wide screen unless the reader closed it', () => {
  expect(initialPaneState(true, null)).toBe('open');
  expect(initialPaneState(true, undefined)).toBe('open');
  expect(initialPaneState(true, 'open')).toBe('open');
  expect(initialPaneState(true, 'closed')).toBe('closed');
  expect(initialPaneState(true, 'garbage')).toBe('open');
});

it('always starts closed on a narrow screen', () => {
  expect(initialPaneState(false, null)).toBe('closed');
  expect(initialPaneState(false, 'open')).toBe('closed');
  expect(initialPaneState(false, 'closed')).toBe('closed');
});
