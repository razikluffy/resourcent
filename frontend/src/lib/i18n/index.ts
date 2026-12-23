import type { Language } from '@/types/database';
import { en, type TranslationKeys } from './en';
import { ta } from './ta';
import { tanglish } from './tanglish';

export type { TranslationKeys };

const dictionaries: Record<Language, TranslationKeys> = {
  en,
  ta,
  tanglish,
};

export function getDictionary(lang: Language): TranslationKeys {
  return dictionaries[lang] ?? en;
}
