// tests/notification/builders/sms-template-builder.ts: te-st-02 rule 02-01's builder for
// CreateSmsTemplateRequest — valid by default, with named with* mutators over Builder<T>'s
// protected set(). The key and both display names carry the qc-{runId} marker (rule 02-02)
// through src/shared/data/synthetic.ts; this file never reaches @faker-js/faker directly, and the
// key in particular must come from qcKey (never the seeded faker, which replays the same
// sequence for every test on a worker and would collide on the field the backend treats as
// unique).
import { Builder } from '@qc/platform-testing';
import { qcKey, qcName } from '../../../src/shared/data/synthetic';
import { Language, PlaceholderType } from '../contract/enums';
import type { CreateSmsTemplateRequest, Token } from '../contract/requests';

type LanguageCode = (typeof Language)[keyof typeof Language];

export class SmsTemplateBuilder extends Builder<CreateSmsTemplateRequest> {
  constructor(private readonly runId: string) {
    super();
  }

  protected defaults(): CreateSmsTemplateRequest {
    return {
      key: qcKey(this.runId),
      names: [
        { language: Language.English, name: qcName(this.runId, 'sms') },
        { language: Language.Arabic, name: qcName(this.runId, 'رسالة') },
      ],
      supportedLanguages: [Language.English, Language.Arabic],
      defaultLanguage: Language.English,
      tokens: [{ name: 'Name', type: PlaceholderType.Name, isRequired: true }],
      texts: [
        { language: Language.English, text: 'Hello {Name}' },
        { language: Language.Arabic, text: 'مرحبا {Name}' },
      ],
      isPriority: false,
      isTargeted: false,
      changeNote: 'qc automation',
    };
  }

  // Replaces this language's name (or adds it, if it wasn't already present).
  withName(lang: LanguageCode, name: string): this {
    const names = this.current.names.filter((entry) => entry.language !== lang);
    names.push({ language: lang, name });
    return this.set('names', names);
  }

  // Replaces this language's text (or adds it, if it wasn't already present).
  withText(lang: LanguageCode, text: string): this {
    const texts = this.current.texts.filter((entry) => entry.language !== lang);
    texts.push({ language: lang, text });
    return this.set('texts', texts);
  }

  withoutText(lang: LanguageCode): this {
    return this.set(
      'texts',
      this.current.texts.filter((entry) => entry.language !== lang),
    );
  }

  withTokens(tokens: Token[]): this {
    return this.set('tokens', tokens);
  }

  // Drops the Arabic name and text, and narrows supportedLanguages to English only.
  englishOnly(): this {
    this.set(
      'names',
      this.current.names.filter((entry) => entry.language === Language.English),
    );
    this.set(
      'texts',
      this.current.texts.filter((entry) => entry.language === Language.English),
    );
    return this.set('supportedLanguages', [Language.English]);
  }
}
