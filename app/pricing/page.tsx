import PublicInfoPage from "@/components/public-info-page";

export default function PricingPage() {
  return (
    <PublicInfoPage
      eyebrow="PRICING"
      title="Pricing information coming soon"
      intro="We will publish pricing details here after the administrator sets the actual prices."
    >
      <section className="public-info-panel public-status-panel">
        <h2>Pricing information coming soon</h2>
        <p>
          No prices are listed yet. Please check back after pricing has been
          confirmed by the administrator.
        </p>
      </section>
    </PublicInfoPage>
  );
}
