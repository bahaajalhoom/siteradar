import { describe, expect, it } from 'vitest';
import { EcommerceSourceError, ecommerceSourceLimit, reviewEcommerceSource } from './ecommerce-seo';

function scan(value: unknown) { return reviewEcommerceSource(JSON.stringify(value)); }
const product = (offer: unknown) => ({'@type':'Product',name:'Product example',offers:offer});

describe('offline Product JSON-LD evidence', () => {
  it('prefers direct offer price, recognizes short or expanded types and includes evidence paths', () => {
    const result = scan({'@context':'https://schema.org',...product({
      '@type':['https://schema.org/Offer'], price:'12.50',priceCurrency:'USD',availability:'InStock',
      priceSpecification:{price:20,priceCurrency:'EUR'},
    })});
    expect(result).toMatchObject({linkedOffers:1,standaloneOffers:0,truncated:false});
    expect(result.products[0].findings).toEqual(expect.arrayContaining([
      {field:'price',path:'$.offers.price',state:'observed',code:'found',value:'12.50'},
      {field:'priceCurrency',path:'$.offers.priceCurrency',state:'observed',code:'found',value:'USD'},
      {field:'availability',path:'$.offers.availability',state:'observed',code:'found',value:'InStock'},
    ]));
  });

  it('resolves one exact same-input graph identifier, without treating dangling or duplicate references as offers', () => {
    const graph = {'@graph':[
      product([{'@id':'#main'},{'@id':'https://outside.test/offers#future'},{'@id':'#dup'}]),
      {'@id':'#main','@type':'Offer',priceSpecification:{'@type':'UnitPriceSpecification',price:45,priceCurrency:'EUR'}},
      {'@id':'#dup','@type':'Offer',price:46,priceCurrency:'EUR'},
      {'@id':'#dup','@type':'Offer',price:47,priceCurrency:'EUR'},
    ]};
    const result = scan(graph);
    expect(result.linkedOffers).toBe(1);
    expect(result.standaloneOffers).toBe(2);
    expect(result.products[0].findings).toEqual(expect.arrayContaining([
      expect.objectContaining({field:'price',path:'$["@graph"][1].priceSpecification.price',value:'45'}),
      expect.objectContaining({field:'availability',code:'absent'}),
    ]));
    expect(result.products[0].findings.filter(item => item.code === 'unmeasured_offer')).toHaveLength(2);
  });

  it('distinguishes zero merchant price and restricted price specifications without choosing a member price', () => {
    const zero = scan(product({'@type':'Offer',price:0,priceCurrency:'USD',availability:'https://schema.org/OutOfStock'}));
    expect(zero.products[0].findings).toEqual(expect.arrayContaining([
      expect.objectContaining({field:'price',state:'observed',value:'0'}),
      expect.objectContaining({field:'merchantPrice',code:'zero_price'}),
    ]));
    const multi = scan(product({'@type':'Offer',priceSpecification:[
      {price:10,priceCurrency:'USD',validForMemberTier:{'@id':'#tier'}},
      {price:12,priceCurrency:'USD',priceType:'https://schema.org/StrikethroughPrice'},
    ]}));
    expect(multi.products[0].findings.some(item => item.code==='price_ambiguous')).toBe(true);
    expect(multi.products[0].findings.some(item => item.field==='price' && item.state==='observed')).toBe(false);
  });

  it('flags aggregate price ranges, unknown currencies and malformed stock values without an eligibility verdict', () => {
    const aggregate = scan(product({'@type':'AggregateOffer',lowPrice:11,highPrice:'10',priceCurrency:'ZZZ',availability:['InStock','PreSale']}));
    expect(aggregate.products[0].findings.map(item => item.code)).toEqual(expect.arrayContaining([
      'range_inverted','currency_unrecognized','aggregate_not_merchant','stock_format',
    ]));
    expect(scan(product({'@type':'Offer',price:'12,50',priceCurrency:'usd'})).products[0].findings.map(item => item.code))
      .toEqual(expect.arrayContaining(['price_format','currency_format']));
  });

  it('rejects scripts and primitive inputs and does not treat other JSON-LD types as products', () => {
    expect(() => reviewEcommerceSource('<script type="application/ld+json">{"@type":"Product"}</script>')).toThrow(EcommerceSourceError);
    expect(() => reviewEcommerceSource('"text"')).toThrow(EcommerceSourceError);
    expect(() => reviewEcommerceSource(' '.repeat(ecommerceSourceLimit+1))).toThrow(EcommerceSourceError);
    expect(scan({'@context':{'Product':{'@type':'Product'}},'@type':'Organization'}).products).toEqual([]);
    expect(scan(Array.from({length:35},() => product(null))).truncated).toBe(true);
  });
});
