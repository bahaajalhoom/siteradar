"use client";
import { ToolInputGuide } from "@/components/tool-input-guide";

import { useState, type FormEvent } from 'react';
import { useUiLanguage } from '@/components/ui-language';
import { ecommerceSourceLimit, reviewEcommerceSource, type EcommerceFinding, type EcommerceReview } from '@/lib/ecommerce-seo';
import styles from './ecommerce-seo.module.css';

const example = JSON.stringify({
  "@context":"https://schema.org",
  "@type":"Product",
  "name":"Sample notebook",
  "offers":{"@type":"Offer","price":"12.50","priceCurrency":"USD","availability":"https://schema.org/InStock"},
},null,2);

export function EcommerceSeo() {
  const { language } = useUiLanguage();
  const ar = language === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const [source, setSource] = useState('');
  const [result, setResult] = useState<EcommerceReview | null>(null);
  const [error, setError] = useState('');
  const number = new Intl.NumberFormat(language);
  function change(value: string) { setSource(value);setError('');setResult(null); }
  function submit(event: FormEvent) {
    event.preventDefault();
    setResult(null);
    setError('');
    if (!source.trim()) {setError(t('Paste Product JSON-LD to start.','الصق JSON-LD للمنتج وابدأ الفحص.'));return;}
    try {setResult(reviewEcommerceSource(source));}
    catch {setError(t('Use a valid JSON object or array. Remove HTML script tags and stay within the character limit.',
      'استخدم كائنًا أو مصفوفة JSON بصيغة سليمة. احذف وسوم HTML الخاصة بالسكربت والتزم بالحد المسموح.'));}
  }
  const fieldLabels: Record<EcommerceFinding['field'],string> = {
    product:t('Product','المنتج'),name:t('Product name','اسم المنتج'),offer:t('Offer','العرض'),
    price:t('Active price','السعر الحالي'),lowPrice:t('Lowest price','أقل سعر'),highPrice:t('Highest price','أعلى سعر'),
    priceCurrency:t('Price currency','عملة السعر'),availability:t('Stock status','حالة التوفر'),
    merchantPrice:t('Merchant price note','ملاحظة سعر التاجر'),aggregateKind:t('Aggregate offer note','ملاحظة العرض المجمّع'),
  };
  function message(finding: EcommerceFinding) {
    const copy: Record<EcommerceFinding['code'],string> = {
      found:t('Observed in the supplied source.','موجود في المصدر الملصوق.'),
      absent:finding.field === 'availability'
        ? t('Not supplied. Stock status is recommended for product offers.','غير موجود. يُنصح بإضافة حالة التوفر لعروض المنتجات.')
        : finding.field === 'offer'
        ? t('No offers linked to this product. A review-only product snippet can use other evidence not tested here.',
          'ما في عروض مرتبطة بهذا المنتج. مقتطفات المراجعات ممكن تعتمد على بيانات ثانية ما فحصناها هون.')
        : t('Not present at this location.','غير موجود في هذا المسار.'),
      unmeasured_offer:t('Offer reference is missing, ambiguous, or outside the pasted data.',
        'مرجع العرض ناقص، غير واضح، أو خارج النص الملصوق.'),
      untyped_offer:t('Use a single recognized Offer or AggregateOffer type.','استخدم نوع عرض واحد واضح: Offer أو AggregateOffer.'),
      price_format:t('Expected a finite, nonnegative number using a decimal point.','المتوقع رقم غير سالب ومحدود، مع نقطة للفاصل العشري.'),
      price_ambiguous:t('Could not identify one active price in the supplied price specifications.','ما قدرنا نحدد سعر حالي واحد من تفاصيل التسعير الملصوقة.'),
      currency_format:t('Expected a three-letter uppercase currency code, such as USD.','المتوقع رمز عملة من ٣ أحرف كبيرة، مثل USD.'),
      currency_unrecognized:t('The code has the expected shape but this browser does not recognize it. Verify separately.',
        'شكل الرمز صحيح لكن المتصفح ما تعرّف عليه. تحقّق منه بشكل مستقل.'),
      stock_format:t('Use one Google-documented stock value, such as InStock or OutOfStock.',
        'استخدم قيمة توفر واحدة مذكورة في دليل Google، مثل InStock أو OutOfStock.'),
      zero_price:t('Zero can be used in product snippets, but merchant listings require an active price above zero.',
        'الصفر ممكن في مقتطفات المنتجات، لكن قوائم التجار تتطلب سعرًا حاليًا أكبر من صفر.'),
      range_inverted:t('The highest price is lower than the lowest price.','أعلى سعر أقل من أدنى سعر.'),
      aggregate_not_merchant:t('AggregateOffer describes a range. It is not a merchant Offer.','AggregateOffer يصف نطاق أسعار، مش عرض تاجر فردي.'),
      skipped_high_price:t('Optional for the aggregate range.','اختياري لنطاق العرض المجمّع.'),
      name_format:t('Expected a nonempty product name.','المتوقع اسم منتج غير فارغ.'),
    };
    return copy[finding.code];
  }
  return (
    <main className={`public-container ${styles.page}`} lang={language} dir={ar ? 'rtl' : 'ltr'}>
      <header className={styles.hero}>
        <p className={styles.kicker}>SiteRadar / {t('E-commerce SEO','تحسين ظهور المتاجر')}</p>
        <h1>{t('Product JSON-LD Review','فحص JSON-LD للمنتجات')}</h1>
        <p>{t('Check Product and Offer markup for prices, currencies and stock status. See the JSON path behind each result.',
          'افحص وسوم المنتجات والعروض والأسعار والعملات والتوفر. كل نتيجة معها مسارها في JSON.')}</p>
        <p className={styles.privacy}>{t('Pasted source only. Nothing is uploaded, executed, fetched or changed.',
          'المصدر الملصوق فقط. ما بنرفع أو بنشغّل أو بنجلب أو بنعدّل أي شي.')}</p>
      </header>
      <div className={styles.layout}>
        <form onSubmit={submit} className={styles.panel} aria-labelledby="ecom-input-heading">
          <div className={styles.bar}>
            <h2 id="ecom-input-heading">{t('1. Paste your JSON-LD','١. الصق JSON-LD')}</h2>
            <button type="button" className={styles.secondary} onClick={() => change(example)}>{t('Load example','تحميل مثال')}</button>
          </div>
          <label htmlFor="ecommerce-source">{t('Product JSON-LD source','مصدر JSON-LD للمنتج')}</label>
          <textarea id="ecommerce-source" dir="ltr" spellCheck={false} rows={15} maxLength={ecommerceSourceLimit}
            value={source} onChange={event => change(event.currentTarget.value)}
            aria-describedby="ecommerce-hint" placeholder={'{"@type":"Product", "name":"…"}'} />
          <p id="ecommerce-hint" className={styles.hint}>{number.format(source.length)} / {number.format(ecommerceSourceLimit)} {t('characters. Paste JSON only, without script tags.','حرف. الصق JSON فقط بدون وسوم script.')}</p>
          <button className="btn" type="submit">{t('Review markup','افحص البيانات')}</button>
          {error && <p className={styles.error} role="alert">{error}</p>}
        </form>
        <aside className={styles.panel} aria-labelledby="ecom-scope-heading">
          <h2 id="ecom-scope-heading">{t('What this does not verify','شو مش ضمن الفحص؟')}</h2>
          <p>{t('We do not verify what shoppers see, validate remote JSON-LD context, or predict Google eligibility, indexing or placement.',
            'ما بنتحقق من اللي بيشوفه المتسوق، ولا نفحص سياقات JSON-LD الخارجية، ولا نتنبأ بأهلية الظهور أو الفهرسة أو الترتيب في Google.')}</p>
          <p className={styles.hint}>{t('Local references resolve only when their exact @id has one definition in your pasted input.',
            'بنقرأ المراجع المحلية بس لما قيمة @id إلها تعريف واحد في النص نفسه.')}</p>
          <ul className={styles.links}>
            <li><a href="https://developers.google.com/search/docs/appearance/structured-data/product-snippet">{t('Google: Product snippets','Google: مقتطفات المنتجات')}</a></li>
            <li><a href="https://developers.google.com/search/docs/appearance/structured-data/merchant-listing">{t('Google: Merchant listings','Google: قوائم التجار')}</a></li>
          </ul>
        </aside>
      </div>
      {result && <section className={styles.results} aria-labelledby="ecom-results-heading">
        <div className={styles.panel}>
          <h2 id="ecom-results-heading">{t('2. Review supplied evidence','٢. راجع الأدلة الملصوقة')}</h2>
          <p role="status">{number.format(result.products.length)} {t('products reviewed','منتج مفحوص')} · {number.format(result.linkedOffers)} {t('linked offers','عرض مرتبط')}</p>
          {result.standaloneOffers > 0 && <p className={styles.hint}>{number.format(result.standaloneOffers)} {t('other Offer or AggregateOffer nodes were detected outside reviewed product offers.',
            'وسم Offer أو AggregateOffer إضافي خارج العروض المرتبطة بالمنتجات اللي فحصناها.')}</p>}
          {!result.products.length && <p className={styles.error}>{t('No Product nodes were observed in the supplied JSON-LD.','ما لقينا عناصر Product في JSON-LD الملصوق.')}</p>}
          {result.truncated && <p className={styles.hint}>{t('Review limit reached. Paste a smaller block to see the remaining evidence.','وصلنا لحد المراجعة. الصق جزء أصغر حتى تشوف باقي الأدلة.')}</p>}
        </div>
        {result.products.map((product,index) => <article key={product.path} className={styles.panel}>
          <div className={styles.bar}>
            <h3 dir="auto">{product.name || t('Unnamed product','منتج بدون اسم')} <bdi>#{number.format(index+1)}</bdi></h3>
            <code dir="ltr">{product.path}</code>
          </div>
          <ul className={styles.findings}>
            {product.findings.map((item,row) => <li key={row}>
              <div className={styles.bar}>
                <strong>{fieldLabels[item.field]}</strong>
                <span className={styles.badge} data-state={item.state}>
                  {item.state === 'observed' ? t('Observed','مرصود') : item.state === 'missing' ? t('Not supplied','غير ملصوق') : t('Review','راجع')}
                </span>
              </div>
              <p>{message(item)}</p>
              <p className={styles.hint}>{t('Path:','المسار:')} <code dir="ltr">{item.path}</code>
                {item.value !== undefined && <> · {t('Value:','القيمة:')} <bdi>{item.value === '' ? '""' : item.value}</bdi></>}</p>
            </li>)}
          </ul>
        </article>)}
      </section>}
  <ToolInputGuide tool="product" />
    </main>
  );
}
