import { render } from '@testing-library/react';
import { it, expect } from 'vitest';
import App from './App';

it('TC-app-1: App renders', () => {
  const { container } = render(<App />);
  expect(container.firstChild).not.toBeNull();
});
