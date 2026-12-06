import { load } from 'cheerio';

export const ruleLimits = { html: 250000, json: 32000, rules: 30, count: 100000, name: 90, value: 200 } as const;
export type AttributeRule = { name: string; mode: 'present' | 'missing' | 'equals'; value?: string };
export type HtmlAuditRule = { name: string; tag: string; attribute?: AttributeRule; min?: number; max?: number };
export type RuleProblem = 'empty_rules' | 'bad_format' | 'too_many_rules' | 'invalid_rule' | 'invalid_bounds' | 'invalid_html';

export class RuleInputError extends Error {
  constructor(public code: RuleProblem, public index?: number) { super(code); }
}

const tagName = /^(?:\*|[a-z][a-z0-9:-]{0,63})$/i;
const attributeName = /^[a-z_][a-z0-9_:.\-]{0,63}$/i;
const count = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= ruleLimits.count;
function record(value: unknown, names: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(key => names.includes(key));
}

export function validateAuditRules(input: unknown): HtmlAuditRule[] {
  if (!Array.isArray(input) || input.length === 0) throw new RuleInputError('empty_rules');
  if (input.length > ruleLimits.rules) throw new RuleInputError('too_many_rules');
  return input.map((raw, index) => {
    if (!record(raw, ['name','tag','attribute','min','max'])) throw new RuleInputError('invalid_rule', index);
    const { name, tag, attribute, min, max } = raw;
    if (typeof name !== 'string' || !name.trim() || name.length > ruleLimits.name || typeof tag !== 'string' || !tagName.test(tag.trim())) {
      throw new RuleInputError('invalid_rule', index);
    }
    if ((min === undefined && max === undefined) || (min !== undefined && !count(min)) ||
      (max !== undefined && !count(max)) || (typeof min === 'number' && typeof max === 'number' && min > max)) {
      throw new RuleInputError('invalid_bounds', index);
    }
    let normalized: AttributeRule | undefined;
    if (attribute !== undefined) {
      if (!record(attribute, ['name','mode','value'])) throw new RuleInputError('invalid_rule', index);
      const { name: attrName, mode, value } = attribute;
      if (typeof attrName !== 'string' || !attributeName.test(attrName.trim()) ||
        (mode !== 'present' && mode !== 'missing' && mode !== 'equals') ||
        (mode === 'equals' ? typeof value !== 'string' || value.length > ruleLimits.value : value !== undefined)) {
        throw new RuleInputError('invalid_rule', index);
      }
      normalized = { name: attrName.trim().toLowerCase(), mode, ...(typeof value === 'string' ? {value} : {}) };
    }
    return { name: name.trim(), tag: tag.trim().toLowerCase(), ...(normalized ? {attribute:normalized} : {}),
      ...(typeof min === 'number' ? {min} : {}), ...(typeof max === 'number' ? {max} : {}) };
  });
}

export function importAuditRules(text: string) {
  if (!text.trim() || new TextEncoder().encode(text).length > ruleLimits.json) throw new RuleInputError('bad_format');
  let input: unknown;
  try { input = JSON.parse(text); } catch { throw new RuleInputError('bad_format'); }
  if (!record(input, ['version','rules']) || input.version !== 1) throw new RuleInputError('bad_format');
  return validateAuditRules(input.rules);
}

export function exportAuditRules(rules: unknown) {
  const payload = JSON.stringify({version:1,rules:validateAuditRules(rules)}, null, 2);
  if (new TextEncoder().encode(payload).length > ruleLimits.json) throw new RuleInputError('bad_format');
  return payload;
}

export function runHtmlAuditRules(html: string, input: unknown) {
  if (!html.trim() || html.length > ruleLimits.html) throw new RuleInputError('invalid_html');
  const rules = validateAuditRules(input);
  // Parse into Cheerio's inert JS tree, not a browser DOM. No iframe/image loading, script execution, or selector injection.
  const tree = load(html, { sourceCodeLocationInfo: true });
  const counts = Array<number>(rules.length).fill(0);
  // Count only explicitly present, parsed elements; omit synthetic entries (e.g. an implicit body).
  const elements = tree('*').filter((_,element) => {
    const location = element.sourceCodeLocation;
    return !!location && 'startTag' in location && !!location.startTag;
  });
  if (!elements.length) throw new RuleInputError('invalid_html');
  elements.each((_, element) => {
    if (!('name' in element) || !('attribs' in element)) return;
    for (const [index, rule] of rules.entries()) {
      if (rule.tag !== '*' && element.name !== rule.tag) continue;
      const attribute = rule.attribute;
      if (attribute) {
        const present = Object.hasOwn(element.attribs, attribute.name);
        if (attribute.mode === 'missing' ? present :
          !present || (attribute.mode === 'equals' && element.attribs[attribute.name] !== attribute.value)) continue;
      }
      counts[index]++;
    }
  });
  return rules.map(({name,min,max},index) => ({
    name,min,max,count:counts[index],
    passed:(min === undefined || counts[index] >= min) && (max === undefined || counts[index] <= max),
  }));
}
