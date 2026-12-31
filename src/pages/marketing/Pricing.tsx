import { useShallow } from 'zustand/react/shallow';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Minus } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { LAUNCH_PASS_DAYS, LAUNCH_PASS_USD, priceFor, type CurrencyCode } from '../../lib/plans';
import { effectivePlan, useSession } from '../../store/useSession';
import { cn, formatCurrency } from '../../lib/utils';

interface PlanCard {
  id: 'free' | 'pro' | 'pass';
  name: string;
  meta: string;
  tone: 'lilac' | 'yellow' | 'mint';
  price: (currency: CurrencyCode) => { amount: string; per: string };
  blurb: string;
  cta: string;
  to?: (currency: CurrencyCode) => string;
  features: Array<{ label: string; included: boolean }>;
  featured?: boolean;
}

const PLANS: PlanCard[] = [
  {
    id: 'free',
    name: 'Free',
    meta: 'FOR KICKING THE TIRES',
    tone: 'lilac',
    price: () => ({ amount: '$0', per: 'forever' }),
    blurb: 'The entire studio, one finished file on the house. No account, no card, no timer.',
    cta: 'START FREE',
    to: () => '/studio',
    features: [
      { label: 'Full studio: geometry, lights, camera, motion', included: true },
      { label: 'All 12 materials & 32 looks to preview and tune', included: true },
      { label: 'AI Style Bar (deterministic parser)', included: true },
      { label: 'Local projects, saved presets & export log', included: true },
      { label: '1 export on the house — any format', included: true },
      { label: 'Shareable look links', included: true },
      { label: 'Unlimited exports', included: false },
      { label: 'Shader Lab, Motion Reel & Grain tools', included: false },
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    meta: 'FOR WORKING DESIGNERS',
    tone: 'yellow',
    featured: true,
    price: (currency) => ({ amount: formatCurrency(priceFor('pro', currency), currency), per: '/ month' }),
    blurb: 'Remove the export cap and get first access to every new tool as it leaves the lab.',
    cta: 'GO PRO',
    to: (currency) => `/checkout/success?plan=pro&currency=${currency}`,
    features: [
      { label: 'Everything in Free', included: true },
      { label: 'Unlimited GLB, 4K PNG & 60fps MP4 exports', included: true },
      { label: 'Unlimited saved custom presets', included: true },
      { label: 'GLB compression pass (weld, dedupe, quantize)', included: true },
      { label: 'Early access: Shader Lab, Motion Reel, Grain & Halftone', included: true },
      { label: 'Commercial license for client work', included: true },
      { label: 'Cancel in one click — no phone calls', included: true },
    ],
  },
  {
    id: 'pass',
    name: '7-Day Launch Pass',
    meta: 'ONE PAYMENT · 7 DAYS',
    tone: 'mint',
    price: () => ({ amount: `$${LAUNCH_PASS_USD}`, per: `for ${LAUNCH_PASS_DAYS} days` }),
    blurb: 'Need unlimited exports for a launch week, a client sprint, or a last-minute pitch? Unlock everything in Pro for seven days — no subscription.',
    cta: 'GET 7-DAY PASS',
    to: () => '/checkout/success?plan=pass&currency=USD',
    features: [
      { label: 'Everything in Pro for 7 days', included: true },
      { label: 'Unlimited GLB, 4K PNG & 60fps MP4 exports', included: true },
      { label: 'GLB compression pass', included: true },
      { label: 'Unlimited saved looks & custom presets', included: true },
      { label: 'No renewals — expires automatically after 7 days', included: true },
      { label: 'One-time $15 charge, no card stored', included: true },
    ],
  },
];

const FAQ = [
  {
    q: 'What counts as an export?',
    a: 'Any finished file you download from the studio: a GLB, a 4K PNG, or an MP4. Previewing, tuning materials, saving projects and sharing look links never use up quota.',
  },
  {
    q: 'Is the free export actually free?',
    a: 'Yes. No account and no card. Open the studio, drop an SVG, export one file in any format. The allowance is tracked per browser profile on this device.',
  },
  {
    q: 'Are Pro looks locked on the Free plan?',
    a: 'No. Every material and every one of the 32 looks can be previewed and tuned on Free. Pro is about export volume, saved presets, the compression pass, and new tools — not about hiding the good chrome.',
  },
  {
    q: 'Where do my SVGs and exports go?',
    a: 'Nowhere. SVGs are parsed in the tab, geometry and frames are rendered on your GPU, and projects and export records are saved in IndexedDB on this device. There is no upload step.',
  },
  {
    q: 'What is this checkout?',
    a: 'Checkout is still simulated in this build: no card details are collected and nothing is charged. Upgrading flips your plan on this device and writes a demo receipt to your billing page. A 7-Day Launch Pass expires automatically seven days after purchase.',
  },
  {
    q: 'Can I use exports in client work?',
    a: 'Yes. Files you create belong to you. Pro and the 7-Day Launch Pass include an explicit commercial license; the Free plan is meant for evaluation and personal projects.',
  },
];

export function PricingPage() {
  usePageTitle('Pricing');
  const { plan: rawPlan, passExpiresAt } = useSession(useShallow((s) => ({ plan: s.plan, passExpiresAt: s.passExpiresAt })));
  const plan = effectivePlan(rawPlan, passExpiresAt);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const isInr = currency === 'INR';

  return (
    <PageShell>
      <section className="subhero subhero--center subhero--with-top-pad">
        <Container>
          <div className="subhero__stickers subhero__stickers--center">
            <Sticker tone="yellow" rotate={-2}>
              NO SEATS · NO LICENCE SERVER
            </Sticker>
            <Sticker tone="mint" shape="tag" rotate={2}>
              DEMO CHECKOUT · NO REAL CHARGE
            </Sticker>
          </div>
          <h1 className="display subhero__title subhero__title--center">
            Pricing that fits on a <span className="hl-yellow">sticker.</span>
          </h1>
          <p className="lead subhero__lead subhero__lead--center">
            The studio is free to use, with one finished export on the house. When you need more, pick a monthly plan or
            pay once and keep it. Prices in USD or INR — both are demo amounts.
          </p>
          <div className="pricing-toggle">
            <Segmented
              ariaLabel="Currency"
              value={currency}
              onChange={setCurrency}
              options={[
                { value: 'USD', label: 'USD $' },
                { value: 'INR', label: 'INR ₹' },
              ]}
            />
            {plan !== 'free' && (
              <span className="pricing-current">
                CURRENT PLAN: <strong>{plan === 'pro' ? 'PRO' : '7-DAY LAUNCH PASS'}</strong>
              </span>
            )}
          </div>
        </Container>
      </section>

      <section className="section section--tight section--flush-top">
        <Container>
          <div className="plan-grid">
            {PLANS.map((item) => {
              const p = item.price(currency);
              const isCurrent = plan === item.id;
              const planAmount = item.id === 'free' && isInr ? '₹0' : p.amount;
              const planPer = item.id === 'pass' ? 'for 7 days · $15 USD' : p.per;
              return (
                <div key={item.id} className={cn('plan-wrap', item.featured && 'plan-wrap--featured')}>
                  {item.featured && (
                    <Sticker className="plan-wrap__sticker plan-wrap__sticker--featured" tone="pink" rotate={3}>
                      MOST POPULAR
                    </Sticker>
                  )}
                  <OSWindow
                    className={cn('plan-card', item.featured && 'plan-card--featured')}
                    title={item.name.toUpperCase()}
                    titleMeta={item.meta}
                    tone={item.tone}
                    footer={
                      <>
                        <span>{item.id === 'free' ? 'NO CARD NEEDED' : 'DEMO CHECKOUT'}</span>
                        {isCurrent ? (
                          <span className="plan-card__current">
                            <Check size={13} aria-hidden="true" /> CURRENT PLAN
                          </span>
                        ) : item.to ? (
                          <Link to={item.to(currency)} className={cn('btn btn--sm', item.featured ? 'btn--primary' : item.id === 'pass' ? 'btn--mint' : 'btn--ghost')}>
                            {item.cta} <ArrowRight size={13} aria-hidden="true" />
                          </Link>
                        ) : null}
                      </>
                    }
                  >
                    <div className="plan-card__price">
                      <span className="plan-card__amount">{planAmount}</span>
                      <span className="plan-card__per">{planPer}</span>
                    </div>
                    <p className="plan-card__blurb">{item.blurb}</p>
                    <ul className="plan-card__list">
                      {item.features.map((feature) => (
                        <li key={feature.label} className={cn(!feature.included && 'is-off')}>
                          {feature.included ? (
                            <Check size={15} strokeWidth={3} aria-hidden="true" />
                          ) : (
                            <Minus size={15} strokeWidth={3} aria-hidden="true" />
                          )}
                          <span>{feature.label}</span>
                        </li>
                      ))}
                    </ul>
                  </OSWindow>
                </div>
              );
            })}
          </div>
          <p className="pricing-footnote">
            Prices in USD and INR are placeholders for this local-first demo build. Nothing is charged and no payment details are collected.
          </p>
        </Container>
      </section>

      <section className="section section--tight">
        <Container narrow className="pricing-faq">
          <div className="section-head">
            <div className="section-head__copy">
              <span className="eyebrow">QUESTIONS, ANSWERED</span>
              <h2 className="section-head__title">The fine print, in plain type</h2>
            </div>
          </div>
          <div className="faq-list">
            {FAQ.map((item, index) => (
              <details key={item.q} className="faq-item" open={index === 0}>
                <summary>{item.q}</summary>
                <p className="faq-item__a">{item.a}</p>
              </details>
            ))}
          </div>
          <div className="pricing-more">
            <Link to="/compare" className="link-arrow">
              COMPARE NIHCAS TO OTHER TOOLS <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/settings/billing" className="link-arrow">
              MANAGE BILLING <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
