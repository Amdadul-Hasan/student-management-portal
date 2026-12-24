import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { onTestFinished, vi } from 'vitest';
import { api } from '../../frontend/src/api';


export function LocationDisplay() {
  return <div data-testid="location">{useLocation().pathname}</div>;
}

export function renderWithRouter(ui: ReactElement, { route = '/', path = '*', fakeTimers = false } = {}) {
  if (fakeTimers) vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup(fakeTimers ? { advanceTimers: vi.advanceTimersByTime } : {});
  const result = render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path={path} element={ui} />
      </Routes>
      <LocationDisplay />
    </MemoryRouter>,
  );
  return { ...result, user };
}

export const mockedApi = vi.mocked(api);

export function stubDialog() {
  const proto = HTMLDialogElement.prototype;
  proto.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  proto.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  return { showModal: vi.spyOn(proto, 'showModal'), close: vi.spyOn(proto, 'close') };
}

export function stubLocation() {
  const original = Object.getOwnPropertyDescriptor(window, 'location')!;
  const location = { href: window.location.href };
  Object.defineProperty(window, 'location', { configurable: true, value: location });
  onTestFinished(() => {
    Object.defineProperty(window, 'location', original);
  });
  return location;
}