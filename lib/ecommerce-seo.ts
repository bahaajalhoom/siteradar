export const ecommerceSourceLimit = 180_000;
const maxNodes = 12_000;
const maxDepth = 60;
type Node = Record<string, unknown>;
type AtNode = {node: Node; path: string};
type Field = 'product' | 'name' | 'offer' | 'price' | 'lowPrice' | 'highPrice' | 'priceCurrency' | 'availability' | 'merchantPrice' | 'aggregateKind';
export type EcommerceFinding = {
  field: Field;
  state: 'observed' | 'missing' | 'review';
  code: 'found' | 'absent' | 'unmeasured_offer' | 'untyped_offer' | 'price_format' | 'price_ambiguous' |
    'currency_format' | 'currency_unrecognized' | 'stock_format' | 'zero_price' | 'range_inverted' |
    'aggregate_not_merchant' | 'skipped_high_price' | 'name_format';
  path: string;
  value?: string;
};
export type EcommerceReview = {
  products: {name: string; path: string; findings: EcommerceFinding[]; offers: number}[];
  linkedOffers: number; standaloneOffers: number; truncated: boolean;
};
export class EcommerceSourceError extends Error {}

const stock = new Set([
  'BackOrder', 'Discontinued', 'InStock', 'InStoreOnly', 'LimitedAvailability',
  'OnlineOnly', 'OutOfStock', 'PreOrder', 'PreSale', 'SoldOut',
]);
const currencies = new Set(Intl.supportedValuesOf('currency'));
const own = (node: Node, key: string) => Object.hasOwn(node,key);
const asNode = (value: unknown): Node | null => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Node : null;
const schemaName = (value: unknown) => typeof value === 'string' ? value.replace(/^https?:\/\/schema\.org\//,'') : '';
const hasType = (node: Node, type: string) => (Array.isArray(node['@type']) ? node['@type'] : [node['@type']]).some(value => schemaName(value) === type);
const fieldPath = (path: string, field: string) => /^[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(field)
  ? path + '.' + field : path + '[' + JSON.stringify(field.slice(0,80)) + ']';
const evidence = (value: unknown) => {
  if (typeof value === 'string') return value.length > 135 ? value.slice(0,135) + '…' : value;
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return String(value);
  if (Array.isArray(value)) return '[…]';
  return asNode(value) ? '{…}' : undefined;
};
function amount(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === 'string' && /^[0-9]+(?:\.[0-9]+)?$/.test(value) && Number.isFinite(Number(value))) return Number(value);
  return null;
}
function presentValue(field: Field, path: string, value: unknown, passed: boolean, invalid: EcommerceFinding['code']): EcommerceFinding {
  return {field,path,state:value === undefined ? 'missing' : passed ? 'observed' : 'review',
    code:value === undefined ? 'absent' : passed ? 'found' : invalid,value:evidence(value)};
}
function priceFinding(field: Field,path: string,value: unknown) {
  return presentValue(field,path,value,amount(value) !== null,'price_format');
}
function currencyFinding(path: string,value: unknown): EcommerceFinding {
  const valid = typeof value === 'string' && /^[A-Z]{3}$/.test(value);
  if (valid && !currencies.has(value)) return {field:'priceCurrency',path,state:'review',code:'currency_unrecognized',value};
  return presentValue('priceCurrency',path,value,valid,'currency_format');
}
function availabilityFinding(path: string,value: unknown) {
  return presentValue('availability',path,value,stock.has(schemaName(value)),'stock_format');
}
function entries(value: unknown,path: string) {
  return Array.isArray(value)
    ? value.map((item,index) => ({value:item,path:path + '[' + index + ']'}))
    : [{value,path}];
}

export function reviewEcommerceSource(source: string): EcommerceReview {
  if (!source.trim() || source.length > ecommerceSourceLimit) throw new EcommerceSourceError('Enter JSON-LD within the length limit.');
  let document: unknown;
  try { document = JSON.parse(source); } catch { throw new EcommerceSourceError('Paste valid JSON, without script tags.'); }
  if (!asNode(document) && !Array.isArray(document)) throw new EcommerceSourceError('Paste a JSON-LD object or array.');

  const byId = new Map<string,AtNode[]>();
  const productNodes: AtNode[] = [], offerNodes: AtNode[] = [];
  const pending = [{value:document,path:'$',depth:0}];
  let traversed = 0, truncated = false;
  while (pending.length) {
    const current = pending.pop()!;
    if (current.depth > maxDepth || ++traversed > maxNodes) {truncated = true;break;}
    if (Array.isArray(current.value)) {
      for (let index=current.value.length-1;index>=0;index--) {
        pending.push({value:current.value[index],path:current.path + '[' + index + ']',depth:current.depth+1});
      }
      continue;
    }
    const node = asNode(current.value);
    if (!node) continue;
    const at = {node,path:current.path};
    if (typeof node['@id'] === 'string' && Object.keys(node).some(key => key !== '@id')) {
      const list = byId.get(node['@id']) ?? [];
      list.push(at);
      byId.set(node['@id'],list);
    }
    if (hasType(node,'Product')) productNodes.push(at);
    if (hasType(node,'Offer') || hasType(node,'AggregateOffer')) offerNodes.push(at);
    for (const [key,value] of Object.entries(node).reverse()) if (key !== '@context') pending.push({
      value,path:fieldPath(current.path,key),depth:current.depth+1,
    });
  }
  function resolve(value: unknown,path: string): AtNode | null {
    const node = asNode(value);
    if (!node) return null;
    if (typeof node['@id'] === 'string' && Object.keys(node).every(key => key === '@id')) {
      const options = byId.get(node['@id']);
      return options?.length === 1 ? options[0] : null;
    }
    return {node,path};
  }
  const seenOffers = new Set<string>();
  let linkedOffers = 0;
  const products = productNodes.slice(0,30).map(product => {
    const {node,path} = product;
    const name = typeof node.name === 'string' ? node.name.trim() : '';
    const findings: EcommerceFinding[] = [
      {field:'product',state:'observed',code:'found',path:fieldPath(path,'@type'),value:'Product'},
      presentValue('name',fieldPath(path,'name'),node.name,!!name,'name_format'),
    ];
    const allOffers = node.offers == null ? [] : entries(node.offers,fieldPath(path,'offers'));
    if (!allOffers.length) findings.push({field:'offer',state:'missing',code:'absent',path:fieldPath(path,'offers')});
    let offers = 0;
    for (const candidate of allOffers.slice(0,15)) {
      const offer = resolve(candidate.value,candidate.path);
      if (!offer) {
        findings.push({field:'offer',state:'review',code:'unmeasured_offer',path:candidate.path,
          value:evidence(asNode(candidate.value)?.['@id'] ?? candidate.value)});
        continue;
      }
      const isAggregate = hasType(offer.node,'AggregateOffer');
      if (!isAggregate && !hasType(offer.node,'Offer')) {
        findings.push({field:'offer',state:'review',code:'untyped_offer',path:fieldPath(offer.path,'@type'),value:evidence(offer.node['@type'])});
        continue;
      }
      if (isAggregate && hasType(offer.node,'Offer')) {
        findings.push({field:'offer',state:'review',code:'untyped_offer',path:fieldPath(offer.path,'@type'),value:evidence(offer.node['@type'])});
        continue;
      }
      ++offers;
      if (!seenOffers.has(offer.path)) { ++linkedOffers; seenOffers.add(offer.path); }
      const q = (field: string) => fieldPath(offer.path,field);
      findings.push({field:'offer',state:'observed',code:'found',path:q('@type'),value:isAggregate ? 'AggregateOffer' : 'Offer'});
      if (isAggregate) {
        findings.push(priceFinding('lowPrice',q('lowPrice'),offer.node.lowPrice),currencyFinding(q('priceCurrency'),offer.node.priceCurrency));
        if (own(offer.node,'highPrice')) {
          const low = amount(offer.node.lowPrice), high = amount(offer.node.highPrice);
          findings.push(low !== null && high !== null && high < low
            ? {field:'highPrice',state:'review',code:'range_inverted',path:q('highPrice'),value:evidence(offer.node.highPrice)}
            : priceFinding('highPrice',q('highPrice'),offer.node.highPrice));
        } else findings.push({field:'highPrice',state:'missing',code:'skipped_high_price',path:q('highPrice')});
        findings.push({field:'aggregateKind',state:'review',code:'aggregate_not_merchant',path:q('@type'),value:'AggregateOffer'});
        if (own(offer.node,'availability')) findings.push(availabilityFinding(q('availability'),offer.node.availability));
        continue;
      }
      let price = offer.node.price, currency = offer.node.priceCurrency;
      let pricePath = q('price'), currencyPath = q('priceCurrency');
      let ambiguous = false;
      if (!own(offer.node,'price') && own(offer.node,'priceSpecification')) {
        const resolved = entries(offer.node.priceSpecification,q('priceSpecification')).map(item => resolve(item.value,item.path));
        const ordinary = resolved.filter((item): item is AtNode => !!item && own(item.node,'price') &&
          !own(item.node,'priceType') && !own(item.node,'validForMemberTier'));
        if (ordinary.length === 1 && resolved.every(Boolean)) {
          const spec = ordinary[0];
          price = spec.node.price; currency = spec.node.priceCurrency;
          pricePath = fieldPath(spec.path,'price'); currencyPath = fieldPath(spec.path,'priceCurrency');
        } else {
          if (ordinary.length || resolved.some(item => item === null) || resolved.some(item => item && own(item.node,'price'))) ambiguous = true;
          pricePath = fieldPath(q('priceSpecification'),'price');
          currencyPath = fieldPath(q('priceSpecification'),'priceCurrency');
          currency = undefined;
        }
      }
      if (ambiguous) findings.push({field:'price',state:'review',code:'price_ambiguous',path:q('priceSpecification')});
      else {
        findings.push(priceFinding('price',pricePath,price),currencyFinding(currencyPath,currency));
        if (amount(price) === 0) findings.push({field:'merchantPrice',state:'review',code:'zero_price',path:pricePath,value:evidence(price)});
      }
      findings.push(availabilityFinding(q('availability'),offer.node.availability));
    }
    if (allOffers.length > 15) truncated = true;
    return {name:name.slice(0,125),path,findings,offers};
  });
  return {products,linkedOffers,standaloneOffers:offerNodes.filter(item => !seenOffers.has(item.path)).length,
    truncated:truncated || productNodes.length > products.length};
}
