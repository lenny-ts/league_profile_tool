import '@testing-library/jest-dom/vitest';
import type {} from 'vitest/jsdom';

// Node's native localStorage can shadow jsdom's per-test-file storage.
Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: jsdom.window.localStorage,
});

// jsdom doesn't implement the native <dialog> API — polyfill it for tests
HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
    this.dispatchEvent(new Event('open'));
};

HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
};
