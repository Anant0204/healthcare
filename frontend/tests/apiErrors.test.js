import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatApiErrorMessage } from '../src/services/apiClient.js';

describe('formatApiErrorMessage', () => {
  it('joins VALIDATION_ERROR detail messages with spaces', () => {
    const data = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: [
          { path: 'title', message: 'Title must be at least 3 characters.' },
          { path: 'description', message: 'Description must be at least 5 characters.' },
        ],
      },
    };
    assert.equal(
      formatApiErrorMessage(data, 400),
      'Title must be at least 3 characters. Description must be at least 5 characters.'
    );
  });

  it('deduplicates repeated validation detail messages', () => {
    const data = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: [
          { path: 'title', message: 'Title must be at least 3 characters.' },
          { path: 'title', message: 'Title must be at least 3 characters.' },
          { path: 'description', message: 'Description must be at least 5 characters.' },
        ],
      },
    };
    assert.equal(
      formatApiErrorMessage(data, 400),
      'Title must be at least 3 characters. Description must be at least 5 characters.'
    );
  });

  it('limits joined validation messages to at most 3', () => {
    const data = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: [
          { path: 'a', message: 'First error.' },
          { path: 'b', message: 'Second error.' },
          { path: 'c', message: 'Third error.' },
          { path: 'd', message: 'Fourth error.' },
        ],
      },
    };
    assert.equal(
      formatApiErrorMessage(data, 400),
      'First error. Second error. Third error.'
    );
  });

  it('returns error.message for non-validation errors', () => {
    const data = {
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      },
    };
    assert.equal(formatApiErrorMessage(data, 401), 'Invalid email or password.');
  });

  it('falls back to status message when body is null', () => {
    assert.equal(formatApiErrorMessage(null, 502), 'Request failed with status 502');
  });
  it('names the field for default length messages (e.g. long location)', () => {
    const data = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: [{ path: 'location', message: 'String must contain at most 150 character(s)' }],
      },
    };
    assert.equal(formatApiErrorMessage(data, 400), 'Location must be 150 characters or less.');
  });

  it('keeps custom messages unchanged', () => {
    const data = {
      error: {
        code: 'VALIDATION_ERROR',
        details: [{ path: 'title', message: 'Title must be at least 3 characters.' }],
      },
    };
    assert.equal(formatApiErrorMessage(data, 400), 'Title must be at least 3 characters.');
  });
});

