"use client";

import Link from "next/link";
import { ArrowRight, Check } from "@phosphor-icons/react";
import { UiText } from "./ui-language";

const features = [
  "Unlimited projects",
  "Unlimited scans per project",
  "Unlimited saved keywords",
  "SEO, Lighthouse and accessibility audits",
  "Saved reports, exports and repair prompts",
];

export function PricingPlans({ initialSignedIn = false }: { initialSignedIn?: boolean }) {
  return (
    <div className="pricing-grid free-pricing-grid">
      <article className="price-plan available-plan">
        <div className="plan-heading"><h2><UiText text="Free" /></h2></div>
        <div className="plan-price">
          <strong dir="ltr">$0</strong>
          <span><UiText text="No subscription" /></span>
        </div>
        <Link className="btn primary full" href={initialSignedIn ? "/app" : "/sign-up"}>
          <UiText text={initialSignedIn ? "Open workspace" : "Start with Free"} /><ArrowRight size={17} />
        </Link>
        <ul>{features.map(feature => <li key={feature}><Check size={16} /><UiText text={feature} /></li>)}</ul>
      </article>
    </div>
  );
}
