// tests/unit/assertions.spec.ts: te-st-04's envelope matchers — toBeCatalogueError,
// toHaveValidationError, and the responseCode-0 gotcha toBeSuccess guards against (be-lib-72).
// ApiResult values are built by hand here; no toApiResult/network involved.
import { test, expect as baseExpect } from '@playwright/test';
import { expect } from '../../src/platform-testing/assertions';
import type { ApiResult } from '../../src/platform-testing/api-result';

function makeResult(overrides: Partial<ApiResult<unknown>> = {}): ApiResult<unknown> {
  return {
    httpStatus: 200,
    envelope: null,
    data: null,
    failure: null,
    correlationId: 'corr-1',
    contentType: 'application/json',
    parseError: null,
    ...overrides,
  };
}

test('[local] matchers: toBeCatalogueError passes on code and status, fails on a status mismatch, fails fast on an unknown code', () => {
  const result = makeResult({
    httpStatus: 403,
    envelope: {
      responseCode: 403,
      isSuccess: false,
      validationList: null,
      responseData: { success: false, category: 3, code: 'PlatformOnly' },
    },
    failure: { success: false, category: 3, code: 'PlatformOnly' },
  });

  expect(result).toBeCatalogueError('PlatformOnly');

  baseExpect(() => expect(makeResult({ ...result, httpStatus: 404 })).toBeCatalogueError('PlatformOnly')).toThrow();

  baseExpect(() => expect(result).toBeCatalogueError('NotARealCode')).toThrow(/catalogue/i);
});

test('[local] matchers: toHaveValidationError matches "Names" and "names[0].name" for field "names", and checks errorCode when given', () => {
  const exact = makeResult({
    httpStatus: 400,
    envelope: {
      responseCode: 400,
      isSuccess: false,
      validationList: [{ fieldName: 'Names', errorCode: 'Required', validationMessage: null, page: null }],
      responseData: null,
    },
  });
  expect(exact).toHaveValidationError('names');
  expect(exact).toHaveValidationError('names', 'Required');
  baseExpect(() => expect(exact).toHaveValidationError('names', 'WrongCode')).toThrow();

  const indexed = makeResult({
    httpStatus: 400,
    envelope: {
      responseCode: 400,
      isSuccess: false,
      validationList: [{ fieldName: 'names[0].name', errorCode: 'TooLong', validationMessage: null, page: null }],
      responseData: null,
    },
  });
  expect(indexed).toHaveValidationError('names');

  const notMatching = makeResult({
    httpStatus: 400,
    envelope: {
      responseCode: 400,
      isSuccess: false,
      validationList: [{ fieldName: 'namesSuffix', errorCode: 'Required', validationMessage: null, page: null }],
      responseData: null,
    },
  });
  baseExpect(() => expect(notMatching).toHaveValidationError('names')).toThrow();
});

test('[local] matchers: toBeSuccess fails when responseCode is 0', () => {
  const result = makeResult({
    httpStatus: 200,
    envelope: { responseCode: 0, isSuccess: false, validationList: null, responseData: null },
  });

  baseExpect(() => expect(result).toBeSuccess()).toThrow();
});
