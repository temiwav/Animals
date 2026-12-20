import { Link } from 'react-router-dom'
import { Mail, MapPin, Phone, PawPrint, ShieldCheck, HeartHandshake, Globe } from 'lucide-react'
import { Button, Field, Input } from '@/components/ui'
import { useState } from 'react'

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
