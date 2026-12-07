// tests/unit/sms-template-builder.spec.ts: te-st-02 rule 02-01's builder tests — valid-by-default
// output against CreateSmsTemplateRequest, the qc key format (rule 02-02), englishOnly's language
// narrowing, and the texts/tokens placeholder-declaration invariant the default template (and any
// mutation of it) must keep.
import { test, expect } from '@playwright/test';
import { QC_KEY_FORMAT } from '../../src/shared/data/synthetic';
import { Language } from '../notification/support/pinned-dev-enums';
import { CreateSmsTemplateRequestSchema } from '../notification/support/sms-template-request-schemas';
import { SmsTemplateBuilder } from '../notification/support/sms-template-builder';

const RUN_ID = 'r7f3a';

function placeholdersIn(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
}

test('[local] builder: the default SMS template is valid against CreateSmsTemplateRequest', () => {
  const built = new SmsTemplateBuilder(RUN_ID).build();

  expect(() => CreateSmsTemplateRequestSchema.parse(built)).not.toThrow();
});

test('[local] builder: the default key matches the qc key format', () => {
  const built = new SmsTemplateBuilder(RUN_ID).build();

  expect(built.key).toMatch(QC_KEY_FORMAT);
});

test('[local] builder: englishOnly drops the Arabic name and text and supportedLanguages is [EN]', () => {
  const built = new SmsTemplateBuilder(RUN_ID).englishOnly().build();

  expect(built.names.map((entry) => entry.language)).toEqual([Language.English]);
  expect(built.texts.map((entry) => entry.language)).toEqual([Language.English]);
  expect(built.supportedLanguages).toEqual([Language.English]);
});

test('[local] builder: every text placeholder is declared in tokens', () => {
  const built = new SmsTemplateBuilder(RUN_ID).build();
  const tokenNames = new Set(built.tokens.map((token) => token.name));

  const undeclared = built.texts.flatMap((text) => placeholdersIn(text.text)).filter((name) => !tokenNames.has(name));

  expect(undeclared).toEqual([]);
});
