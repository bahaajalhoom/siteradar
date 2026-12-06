import {describe, expect, it} from 'vitest';
import {exportAuditRules, importAuditRules, ruleLimits, runHtmlAuditRules, validateAuditRules} from './custom-audit-rules';

describe('offline custom HTML rules', () => {
  const missing = { name:'Missing image alt', tag:'img', attribute:{name:'alt',mode:'missing'}, max:0 };
  it('normalizes tag/attribute case, respects empty values and checks count boundaries', () => {
    const results = runHtmlAuditRules(
      '<IMG src="one.jpg"><img ALT=""><img alt="Sun &amp; moon"><img alt="sun &amp; moon">',
      [
        missing,
        {name:'Any alt',tag:'IMG',attribute:{name:'ALT',mode:'present'},min:3,max:3},
        {name:'Empty alt',tag:'img',attribute:{name:'alt',mode:'equals',value:''},min:1,max:1},
        {name:'Exact alt',tag:'*',attribute:{name:'alt',mode:'equals',value:'Sun & moon'},min:1,max:1},
      ]);
    expect(results.map(result => [result.count,result.passed])).toEqual([[1,false],[3,true],[1,true],[1,true]]);
    expect(runHtmlAuditRules('<div>content</div>', [{name:'Explicit body',tag:'body',max:0}])[0].count).toBe(0);
    expect(runHtmlAuditRules('<html><head></head><body>content</body></html>', [{name:'Explicit body',tag:'body',min:1}])[0].count).toBe(1);
  });
  it('does not evaluate scripts, comments, iframe bodies or URL attributes', () => {
    const code = '<!-- <img> --><script>window.location="https://outside.test"; const x="<img>";</script>' +
      '<iframe src="https://outside.test"><img></iframe><div data-html="<img>"></div><img alt="ok">';
    const out = runHtmlAuditRules(code,[missing,{name:'Script elements',tag:'script',min:1,max:1}]);
    expect(out.map(result => [result.count,result.passed])).toEqual([[0,true],[1,true]]);
    expect(() => runHtmlAuditRules('only plain text or comments <!-- <div> -->',[missing])).toThrow('invalid_html');
  });
  it('rejects CSS selectors, JavaScript expressions, bad counts and remote import schemes', () => {
    expect(() => validateAuditRules([{...missing,tag:'img[alt]'}])).toThrow('invalid_rule');
    expect(() => validateAuditRules([{...missing,js:'alert(1)'}])).toThrow('invalid_rule');
    expect(() => validateAuditRules([{...missing,min:3,max:2}])).toThrow('invalid_bounds');
    expect(() => validateAuditRules([{...missing,min:1.1}])).toThrow('invalid_bounds');
    expect(() => importAuditRules('{"version":1,"href":"https://outside.test","rules":[]}')).toThrow('bad_format');
    expect(() => importAuditRules(' '.repeat(ruleLimits.json+1))).toThrow('bad_format');
  });
  it('roundtrips a validated bounded rule set without source HTML', () => {
    const payload = exportAuditRules([missing]);
    expect(importAuditRules(payload)).toEqual([missing]);
    expect(JSON.parse(payload)).toEqual({version:1,rules:[missing]});
    expect(() => exportAuditRules(Array(ruleLimits.rules+1).fill(missing))).toThrow('too_many_rules');
  });
});
