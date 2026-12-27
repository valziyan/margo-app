/**
 * Checks a save against firebase/firestore.rules, read from the file itself so it can't go out of date.
 * It knows the few kinds of check those rules use. The emulator tests (npm run test:rules) run the real thing.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

type Data = Record<string, unknown>;
const text = readFileSync(join(__dirname, '../firebase/firestore.rules'), 'utf8');

function bodyOf(fn: string): string {
  const body = text.match(new RegExp(`function ${fn}\\([^)]*\\) \\{([\\s\\S]*?)\\n    \\}`))?.[1];
  if (!body) throw new Error(`firestore.rules has no ${fn}()`);
  return body;
}
const all = (body: string, re: RegExp) => [...body.matchAll(re)];
const words = (list: string) => all(list, /'([^']+)'/g).map((m) => m[1]);
const size = (v: unknown) => (v as string | unknown[]).length;

/** The most the rules take as an amount of money. */
export const MONEY_MAX = Number(bodyOf('money').match(/v <= (\d+)/)![1]);

/** The most items the rules take in a list, e.g. listMax('validRecipe', 'steps'). */
export function listMax(fn: string, key: string): number {
  const found = bodyOf(fn).match(new RegExp(`d\\.${key}\\.size\\(\\) <= (\\d+)`));
  if (!found) throw new Error(`${fn}() sets no limit for ${key}`);
  return Number(found[1]);
}

function problems(fn: string, d: Data): string[] {
  const body = bodyOf(fn);
  const bad: string[] = [];
  const optional = new Set(all(body, /!\('(\w+)' in d\)/g).map((m) => m[1]));
  const test = (key: string, ok: (v: any) => boolean, why: string) => {
    if (!(key in d) && optional.has(key)) return;
    if (!(key in d) || !ok(d[key])) bad.push(`${key} ${why}`);
  };
  const allowed = words(body.match(/onlyKeys\(\[([\s\S]*?)\]\)/)![1]);
  for (const key of Object.keys(d)) if (!allowed.includes(key)) bad.push(`${key} is not an allowed field`);
  for (const [, key, max] of all(body, /shortText\(d\.(\w+), (\d+)\)/g)) test(key, (v) => typeof v === 'string' && size(v) <= +max, `must be text up to ${max}`);
  for (const [, key] of all(body, /money\(d\.(\w+)\)/g)) test(key, (v) => typeof v === 'number' && v >= 0 && v <= MONEY_MAX, `must be from 0 to ${MONEY_MAX}`);
  for (const [, key, list] of all(body, /d\.(\w+) in \[([^\]]+)\]/g)) test(key, (v) => words(list).includes(v), `must be one of ${list}`);
  for (const [, key, max] of all(body, /d\.(\w+)\.size\(\) <= (\d+)/g)) test(key, (v) => Array.isArray(v) && size(v) <= +max, `can hold ${max}`);
  for (const [, key, min] of all(body, /d\.(\w+) >= (\d+)/g)) test(key, (v) => typeof v === 'number' && v >= +min, `must be at least ${min}`);
  for (const [, key, max] of all(body, /d\.(\w+) <= (\d+)/g)) test(key, (v) => typeof v === 'number' && v <= +max, `must be at most ${max}`);
  for (const [, key, type] of all(body, /request\.resource\.data\.(\w+) is (bool|map)/g)) {
    // The rules allow leaving these out.
    if (key in d && !isA(d[key], type)) bad.push(`${key} must be a ${type}`);
  }
  if (body.includes('validSettings(') && isA(d.settings ?? {}, 'map')) bad.push(...settingsProblems((d.settings ?? {}) as Data));
  return bad;
}

const isA = (v: unknown, type: string) => (type === 'bool' ? typeof v === 'boolean' : !!v && typeof v === 'object' && !Array.isArray(v));

/** The checks inside a business's settings, where a missing value is fine. */
function settingsProblems(s: Data): string[] {
  const body = bodyOf('validSettings');
  const bad: string[] = [];
  for (const [, key] of all(body, /s\.get\('(\w+)', \w+\) is bool/g)) if (key in s && !isA(s[key], 'bool')) bad.push(`settings.${key} must be a bool`);
  for (const [, key, max] of all(body, /shortText\(s\.get\('(\w+)', ''\), (\d+)\)/g)) {
    if (key in s && !(typeof s[key] === 'string' && size(s[key]) <= +max)) bad.push(`settings.${key} must be text up to ${max}`);
  }
  return bad;
}

const CHECKS: [RegExp, string][] = [
  [/^users\/[^/]+$/, 'validAccount'],
  [/^users\/[^/]+\/businesses\/[^/]+$/, 'validBusiness'],
  [/^users\/[^/]+\/businesses\/[^/]+\/ingredients\/[^/]+$/, 'validIngredient'],
  [/^users\/[^/]+\/businesses\/[^/]+\/recipes\/[^/]+$/, 'validRecipe'],
  [/^users\/[^/]+\/businesses\/[^/]+\/combos\/[^/]+$/, 'validCombo'],
];

/** Why the database would refuse this document, or an empty list when it would take it. */
export function refusal(path: string, data: Data): string[] {
  const fn = CHECKS.find(([re]) => re.test(path))?.[1];
  return fn ? problems(fn, data) : ['nothing may be saved here'];
}
