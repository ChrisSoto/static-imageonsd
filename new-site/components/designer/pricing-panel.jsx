import { decorationRates, formatMoney, pricingStepCents, pricingTiers } from '../../lib/designer/pricing.mjs';

export default function PricingPanel() {
  return <section className="card section designer-pricing">
    <div className="mockup-preview-heading"><h2>Decoration pricing</h2><small>Pricing 1 · USD</small></div>
    <p>Decoration per garment by order quantity. Blank garment cost is separate. Rates are a local copy of the price list.</p>
    <div className="designer-pricing-scroll"><table><thead><tr><th>Service</th>{pricingTiers.map(tier => <th key={tier}>{tier}</th>)}</tr></thead><tbody>
      {decorationRates.map(rate => <tr key={rate.id}><th scope="row">{rate.label}</th>{pricingTiers.map((tier, index) => <td key={tier}>{formatMoney(rate.base - pricingStepCents * index)}</td>)}</tr>)}
    </tbody></table></div>
    <div className="designer-pricing-notes"><span><b>Digitizing:</b> $40 one-time per design</span><span><b>Artwork / design:</b> $50 per hour</span><span>Volume rates drop by $2 at each quantity tier, to a $0 minimum.</span></div>
  </section>;
}
