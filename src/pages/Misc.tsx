import { Link } from 'react-router-dom'
import { Mail, MapPin, Phone, PawPrint, ShieldCheck, HeartHandshake, Globe } from 'lucide-react'
import { Button, Field, Input } from '@/components/ui'
import { useState, type ReactNode } from 'react'

export function About() {
  return (
    <div className="container-paw max-w-3xl py-12">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">About PawMart</h1>
      <p className="mt-4 leading-relaxed text-ink/70">
        PawMart is an international marketplace connecting loving families with healthy, individually documented
        dogs and cats. Every animal on PawMart carries a unique ID linked to its own veterinary record — because
        bringing home a companion should begin with trust.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { icon: ShieldCheck, t: 'Documented health', s: 'Vaccinations, exams and certificates per animal' },
          { icon: HeartHandshake, t: 'Welfare first', s: 'Only transport options approved for each animal' },
          { icon: Globe, t: 'International', s: 'Serving the US, UK and Europe' },
        ].map(({ icon: Icon, t, s }) => (
          <div key={t} className="rounded-2xl border border-ink/10 bg-white p-5">
            <Icon className="h-6 w-6 text-green" />
            <p className="mt-2 font-semibold">{t}</p>
            <p className="mt-1 text-sm text-ink/55">{s}</p>
          </div>
        ))}
      </div>
      <Link to="/shop" className="btn-pill mt-8 bg-green text-white">Meet the animals</Link>
    </div>
  )
}

export function Contact() {
  const [sent, setSent] = useState(false)
  return (
    <div className="container-paw py-12">
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">Contact us</h1>
          <p className="mt-3 text-ink/65">Questions about an animal, delivery or documentation? Our care team is here to help.</p>
          <ul className="mt-6 space-y-4 text-sm">
            <li className="flex items-center gap-3"><span className="rounded-xl bg-green/10 p-2.5 text-green"><Mail className="h-5 w-5" /></span> hello@pawmart.example</li>
            <li className="flex items-center gap-3"><span className="rounded-xl bg-green/10 p-2.5 text-green"><Phone className="h-5 w-5" /></span> +1 (555) 010-0100</li>
            <li className="flex items-center gap-3"><span className="rounded-xl bg-green/10 p-2.5 text-green"><MapPin className="h-5 w-5" /></span> PawMart Care Centre</li>
          </ul>
        </div>
        <div className="rounded-3xl border border-ink/10 bg-white p-7">
          {sent ? (
            <p className="rounded-2xl bg-green/5 p-6 text-center text-sm text-green"><PawPrint className="mx-auto mb-2 h-6 w-6" /> Message noted (demo) — support tickets arrive with the backend.</p>
          ) : (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setSent(true) }}>
              <Field label="Name"><Input required placeholder="Your name" /></Field>
              <Field label="Email"><Input required type="email" placeholder="you@example.com" /></Field>
              <Field label="Message"><textarea required rows={4} className="input-field" placeholder="How can we help?" /></Field>
              <Button className="w-full">Send message</Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="container-paw py-24 text-center">
      <PawPrint className="mx-auto h-12 w-12 text-orange" />
      <h1 className="font-display mt-4 text-4xl font-semibold">Page not found</h1>
      <p className="mt-2 text-ink/60">This trail went cold — let's get you back to the animals.</p>
      <Link to="/" className="btn-pill mt-6 bg-green text-white">Go home</Link>
    </div>
  )
}

// ------------------------------------------------------------- info pages
const Page = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="container-paw max-w-3xl py-12">
    <h1 className="font-display text-3xl font-semibold sm:text-4xl">{title}</h1>
    <div className="prose-sm mt-6 space-y-4 text-ink/70 [&_h2]:font-display [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1">
      {children}
    </div>
    <p className="mt-10 rounded-xl bg-beige/60 p-4 text-xs text-ink/50">
      Draft content — owner review required before publication. Last updated: December 2026.
    </p>
  </div>
)

export function FAQ() {
  const faqs = [
    ['Are the animals real?', 'Every PawMart listing is an individual animal with its own ID, photos and veterinary documentation. Breed photos shown on breed pages are reference images, not the animal for sale.'],
    ['How do I buy an animal?', 'Browse the catalogue, open an animal, add it to your cart and check out. Payment is handled securely by our payment partner; an animal is reserved for you while you complete checkout.'],
    ['What documents come with my animal?', 'Each animal may include vaccination records, vet examination notes and other documents. You can view the public health summary before purchase; full private documents unlock in your account after delivery is confirmed.'],
    ['Can I see the animal before buying?', 'Contact us via the Contact page — viewings depend on the animal\'s location and current welfare arrangements.'],
    ['What is Pay-on-Delivery?', 'Where available, you can pay a commitment portion online and the balance on delivery. Eligibility is shown at checkout.'],
    ['What if the animal gets ill after arrival?', 'Contact us immediately with the animal ID and vet report. See the Terms for the health-guarantee and cancellation windows — full terms require owner review.'],
    ['Do you deliver internationally?', 'Delivery options vary per animal and destination. Animals are only transported via approved, welfare-compliant carriers.'],
  ]
  return (
    <Page title="Frequently asked questions">
      {faqs.map(([q, a]) => (
        <div key={q} className="rounded-2xl border border-ink/10 bg-white p-5">
          <p className="font-semibold text-ink">{q}</p>
          <p className="mt-1.5">{a}</p>
        </div>
      ))}
      <p>Still need help? <Link to="/contact" className="font-semibold text-green underline">Contact us</Link>.</p>
    </Page>
  )
}

export function Shipping() {
  return (
    <Page title="Shipping & delivery">
      <h2>How animal delivery works</h2>
      <p>Animals are living companions — not parcels. Every delivery is arranged individually with welfare-compliant carriers after your order is confirmed and payment verified.</p>
      <h2>Options</h2>
      <ul>
        <li><b>Collection</b> — collect your animal in person by arrangement.</li>
        <li><b>Standard delivery</b> — ground transport to supported regions; fee shown at checkout.</li>
        <li><b>Express delivery</b> — priority transport where available.</li>
      </ul>
      <h2>What affects delivery time</h2>
      <p>Distance, destination import requirements, weather, the animal's age and vet clearance. We never rush a journey that isn't safe for the animal.</p>
      <h2>International transport</h2>
      <p>Cross-border transport may require vaccination certificates, import permits and quarantine periods depending on destination law. Additional costs are confirmed before you pay — never after.</p>
      <h2>After delivery</h2>
      <p>You'll receive delivery status updates by email. Please have the animal's documentation ready for your own vet within 72 hours of arrival.</p>
    </Page>
  )
}

export function Privacy() {
  return (
    <Page title="Privacy policy">
      <h2>What we collect</h2>
      <ul>
        <li>Account details (name, email, phone) when you register.</li>
        <li>Delivery addresses when you check out.</li>
        <li>Order and payment history (card details are never stored by us — processed by our payment provider).</li>
        <li>Basic usage data to keep the site working.</li>
      </ul>
      <h2>How we use it</h2>
      <p>To run the marketplace: process orders, arrange delivery, send transactional emails (confirmations, receipts, delivery updates), and protect animal records. We do not sell your data.</p>
      <h2>Animal medical documents</h2>
      <p>Private veterinary documents are stored in protected storage and are only accessible to the animal's purchasing customer and authorised staff.</p>
      <h2>Your rights</h2>
      <p>You can update your profile, request a copy of your data or request deletion by contacting us. Some records may be retained where legally required.</p>
      <p className="text-sm">This policy is a working draft — the operator must review it against applicable law (e.g. GDPR/CCPA equivalents in operating regions) before publication.</p>
    </Page>
  )
}

export function Terms() {
  return (
    <Page title="Terms & conditions">
      <h2>The marketplace</h2>
      <p>PawMart lists individually documented companion animals. Each listing describes one specific animal; breed photos are reference images only.</p>
      <h2>Your responsibilities</h2>
      <ul>
        <li>Provide accurate registration, contact and delivery information.</li>
        <li>Ensure you can legally keep the animal in your location and meet its welfare needs.</li>
        <li>Complete veterinary checks recommended for your animal after arrival.</li>
      </ul>
      <h2>Reservations & payment</h2>
      <p>Placing an order reserves the animal for a limited window shown at checkout. The sale completes when payment is verified by our payment provider. Prices are set per animal and may change at any time before purchase.</p>
      <h2>Cancellation & refunds</h2>
      <p>Cancellation windows and refund conditions are configured per order — contact support before the deadline shown in your order confirmation. Deposits may be non-refundable once transport is arranged.</p>
      <h2>Animal welfare</h2>
      <p>We may refuse or cancel a sale where transport or placement would endanger the animal's welfare or breach applicable law.</p>
      <p className="text-sm">Draft terms — require owner legal review before publication.</p>
    </Page>
  )
}
