// Does a device model fit a product? ONE rule for the Product Tree's Hardware tab and the
// Hardware Catalogue's By Product page, so both always show the same result (4 Dec 2026).
// Only features that are in the application today count (status Active, release Current): a
// planned feature (Future / Deferred) must not make today's hardware "not fit". The data points
// and certifications come from @iotify/core (rules.evalModel, rules.missingCertifications).
import type { R } from '../product-tree/stats';

/** The product's features (with what it needs or includes) that the hardware must serve. */
export function fitFeatures(rules: R, productId: string) {
  return rules.featuresOfSet(rules.withNeeds([productId])).filter((f) => {
    const x = rules.data.features.find((y) => y.id === f.featureId);
    return (x?.status ?? 'Active') === 'Active' && (x?.release_stage ?? 'Current') !== 'Future';
  });
}

/** Fits or not, with the short reason ("Missing: …", "Not certified: …"). */
export function modelFit(
  rules: R,
  productId: string,
  dm: string,
  feats = fitFeatures(rules, productId),
) {
  if (!feats.length) return { ok: true, checked: false, why: '' };
  const ev = rules.evalModel(dm, feats);
  const cm = rules.missingCertifications(dm, [productId]);
  const miss = [
    ...new Set(
      ev.results
        .filter((r) => !r.ok && r.availability !== 'Optional')
        .flatMap((r) => rules.missingText(r.missing)),
    ),
  ];
  const why = [
    cm.length ? `Not certified: ${cm.join(', ')}` : '',
    miss.length ? `Missing: ${miss.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return { ok: ev.all && !cm.length, checked: true, why };
}
