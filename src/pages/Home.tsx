import { Link } from 'react-router-dom'
import { ArrowRight, ShieldCheck, CreditCard, HeartHandshake, Headset, Syringe, Stethoscope, FileCheck2, BadgeCheck, Star, Quote, Send, Check } from 'lucide-react'
import { useState } from 'react'
import { AnimalCard, AnimalImage } from '@/components/AnimalCard'
import { SectionHeading, Button, Input } from '@/components/ui'
import { useAnimals, useBreeds } from '@/hooks/useCatalogue'
import { subscribeNewsletter } from '@/services/catalogue'
import { isFirebaseConfigured } from '@/lib/firebase/config'
import type { Animal } from '@/types'
import { cn } from '@/lib/utils'

function Hero() {
  return (
    <section className="container-paw mt-6 grid gap-4 lg:grid-cols-3">
      {/* Main hero — large left banner */}
      <div className="relative overflow-hidden rounded-3xl lg:col-span-2 lg:row-span-2">
        <AnimalImage src="/images/dog-retriever-golden.jpg" alt="Golden Retriever puppy" className="absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/70 via-ink/35 to-transparent" />
        <div className="relative flex h-full min-h-[420px] flex-col justify-center p-8 text-white sm:p-12 lg:min-h-[560px]">
          <h1 className="font-display max-w-md text-4xl font-bold leading-tight sm:text-5xl">
            Find Your New <span className="text-orange">Best Friend</span>
          </h1>
          <p className="mt-4 max-w-md text-white/85">
            Discover beautiful dogs and cats, each with individual care information and veterinary documentation.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/shop" className="btn-pill bg-green text-white hover:bg-green-600">Shop All</Link>
            <Link to="/breeds" className="btn-pill bg-white/95 text-ink hover:bg-white">Explore Animals</Link>
          </div>
        </div>
      </div>

      {/* Right column — two stacked promos */}
      <Link to="/dogs" className="group relative overflow-hidden rounded-3xl bg-green-deep lg:min-h-[270px]">
        <AnimalImage src="/images/dog-german-shepherd.jpg" alt="German Shepherd" className="absolute inset-0 opacity-90 transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-green-deep/90 via-green-deep/40 to-transparent" />
        <div className="relative flex h-full flex-col justify-end p-7 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-orange">New arrivals</p>
          <h3 className="font-display mt-1 text-2xl font-semibold">Wonderful dogs waiting for you</h3>
          <span className="btn-pill mt-4 w-fit bg-white px-5 py-2 text-xs text-green-deep group-hover:bg-orange group-hover:text-white">
            Shop Dogs <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </Link>
      <Link to="/cats" className="group relative overflow-hidden rounded-3xl bg-beige lg:min-h-[270px]">
        <AnimalImage src="/images/cat-british-shorthair.jpg" alt="British Shorthair cat" className="absolute inset-0 opacity-95 transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/30 to-transparent" />
        <div className="relative flex h-full flex-col justify-end p-7 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-orange">Purr-fect companions</p>
          <h3 className="font-display mt-1 text-2xl font-semibold">Charming cats &amp; kittens</h3>
          <span className="btn-pill mt-4 w-fit bg-white px-5 py-2 text-xs text-ink group-hover:bg-orange group-hover:text-white">
            Shop Cats <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </Link>
    </section>
  )
}

function TrustRow() {
  const items = [
    { icon: ShieldCheck, title: 'Verified Medical Records', sub: 'Every animal, every record' },
    { icon: CreditCard, title: 'Secure Payments', sub: 'Protected checkout options' },
    { icon: HeartHandshake, title: 'Trusted Animal Care', sub: 'Individually managed health' },
    { icon: Headset, title: 'Dedicated Support', sub: 'Here to help, always' },
  ]
  return (
    <section className="container-paw mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map(({ icon: Icon, title, sub }) => (
        <div key={title} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-white p-4">
          <span className="rounded-xl bg-green/10 p-2.5 text-green"><Icon className="h-5 w-5" /></span>
          <div>
            <p className="text-sm font-semibold">{title}</p>
            <p className="text-xs text-ink/55">{sub}</p>
          </div>
        </div>
      ))}
    </section>
  )
}

function CategoryCard({ to, title, img, caption }: { to: string; title: string; img: string; caption: string }) {
  return (
    <Link to={to} className="group relative overflow-hidden rounded-2xl">
      <div className="aspect-[4/3] bg-beige">
        <AnimalImage src={img} alt={title} className="transition duration-500 group-hover:scale-105" />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-ink/70 to-transparent p-4 pt-10 text-white">
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-xs text-white/75">{caption}</p>
        </div>
        <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
      </div>
    </Link>
  )
}

function Categories({ dogCount, catCount, dogBreeds, catBreeds }: { dogCount: number; catCount: number; dogBreeds: number; catBreeds: number }) {
  return (
    <section className="container-paw mt-14">
      <SectionHeading title="Shop by category" sub="Healthy, vet-documented dogs and cats — no accessories, just companions." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <CategoryCard to="/dogs" title="Dogs" caption={`${dogCount} friends waiting`} img="/images/dog-labrador.jpg" />
        <CategoryCard to="/cats" title="Cats" caption={`${catCount} friends waiting`} img="/images/cat-maine-coon.jpg" />
        <CategoryCard to="/breeds#dogs" title="Popular Dog Breeds" caption={`${dogBreeds} breeds`} img="/images/dog-husky.jpg" />
        <CategoryCard to="/breeds#cats" title="Popular Cat Breeds" caption={`${catBreeds} breeds`} img="/images/cat-persian.jpg" />
      </div>
    </section>
  )
}

function AnimalRail({ title, sub, list }: { title: string; sub: string; list: Animal[] }) {
  return (
    <section className="container-paw mt-14">
      <SectionHeading title={title} sub={sub} action={<Link to="/shop" className="btn-pill border border-ink/15 bg-white px-5 py-2 text-xs hover:border-green hover:text-green">View all <ArrowRight className="h-3.5 w-3.5" /></Link>} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {list.map((a) => <AnimalCard key={a.id} animal={a} />)}
      </div>
    </section>
  )
}

function PopularBreeds() {
  const { data: allBreeds } = useBreeds()
  const picks = [...allBreeds.filter(b => b.category === 'dog').slice(0, 3), ...allBreeds.filter(b => b.category === 'cat').slice(0, 3)]
  return (
    <section className="container-paw mt-14">
      <SectionHeading title="Browse by breed" sub="Explore temperament, origin and available animals per breed." action={<Link to="/breeds" className="btn-pill border border-ink/15 bg-white px-5 py-2 text-xs hover:border-green hover:text-green">All breeds</Link>} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {picks.map((b) => (
          <Link key={b.id} to={`/shop?breed=${b.slug}`} className="group overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-card">
            <div className="aspect-square bg-beige"><AnimalImage src={b.image} alt={b.name} className="transition duration-500 group-hover:scale-105" /></div>
            <p className="p-3 text-center text-sm font-semibold group-hover:text-green">{b.name}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}

function VetTrust() {
  const feats = [
    { icon: Syringe, title: 'Vaccination history', sub: 'Full records per animal' },
    { icon: Stethoscope, title: 'Veterinary examinations', sub: 'Fit-for-rehoming checks' },
    { icon: FileCheck2, title: 'Health documentation', sub: 'Microchip & certificates' },
    { icon: BadgeCheck, title: 'Verified records', sub: 'Reviewed before listing' },
  ]
  return (
    <section className="mt-16 bg-beige">
      <div className="container-paw grid items-center gap-10 py-14 lg:grid-cols-2">
        <div className="relative overflow-hidden rounded-3xl">
          <div className="aspect-[4/3]"><AnimalImage src="/images/cat-ragdoll.jpg" alt="Vet-documented Ragdoll kitten" /></div>
          <div className="absolute bottom-4 left-4 rounded-2xl bg-white/95 p-4 shadow-card">
            <p className="flex items-center gap-2 text-sm font-semibold text-green"><ShieldCheck className="h-4 w-4" /> Individual medical record</p>
            <p className="text-xs text-ink/55">Linked to every animal ID</p>
          </div>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-orange">The PawMart Promise</p>
          <h2 className="font-display mt-2 text-3xl font-semibold">Every animal has its own medical record</h2>
          <p className="mt-3 text-ink/65">
            Each PawMart animal carries a unique ID connected to vaccinations, veterinary examinations and health
            documents — reviewed before listing and shared transparently with you.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {feats.map(({ icon: Icon, title, sub }) => (
              <div key={title} className="flex gap-3 rounded-2xl bg-white p-4">
                <span className="h-fit rounded-xl bg-green/10 p-2 text-green"><Icon className="h-5 w-5" /></span>
                <div><p className="text-sm font-semibold">{title}</p><p className="text-xs text-ink/55">{sub}</p></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function Testimonials() {
  // Demonstration testimonials — clearly labelled, not genuine customer reviews.
  const items = [
    { name: 'Amelia R.', role: 'Demonstration review', text: 'The animal profile was so detailed — we knew exactly what care our puppy had received before bringing him home.', stars: 5 },
    { name: 'Daniel K.', role: 'Demonstration review', text: 'Being able to see vaccination and vet exam records up front gave us total confidence in the process.', stars: 5 },
    { name: 'Sofia M.', role: 'Demonstration review', text: 'Beautiful interface, honest health summaries, and the breed pages helped us choose the right companion.', stars: 4 },
  ]
  return (
    <section className="container-paw mt-14">
      <SectionHeading title="What future families can expect" sub="Demonstration testimonials — real reviews arrive with launch." />
      <div className="grid gap-4 md:grid-cols-3">
        {items.map((t) => (
          <figure key={t.name} className="rounded-2xl border border-ink/10 bg-white p-6 shadow-card">
            <Quote className="h-6 w-6 text-orange" />
            <blockquote className="mt-3 text-sm text-ink/75">{t.text}</blockquote>
            <figcaption className="mt-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">{t.name}</p>
                <p className="text-xs text-ink/50">{t.role}</p>
              </div>
              <div className="flex gap-0.5 text-orange">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className={cn('h-3.5 w-3.5', i < t.stars ? 'fill-orange' : 'text-ink/20')} />
                ))}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}

function Newsletter() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'error' | 'done'>('idle')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setState('error')
    if (isFirebaseConfigured) {
      try { await subscribeNewsletter(email) } catch { return setState('error') }
    }
    setState('done')
  }
  return (
    <section className="container-paw mt-16">
      <div className="rounded-3xl bg-green p-8 text-center text-white sm:p-12">
        <h2 className="font-display text-3xl font-semibold">Join the PawMart family</h2>
        <p className="mx-auto mt-2 max-w-md text-white/75">
          Be first to meet new arrivals and hear about breed spotlights. (Visual demo — email delivery arrives with Resend in Phase 3.)
        </p>
        {state === 'done' ? (
          <p className="mx-auto mt-6 flex w-fit items-center gap-2 rounded-full bg-white/15 px-5 py-3 text-sm"><Check className="h-4 w-4 text-orange" /> Thanks! Subscription captured locally.</p>
        ) : (
          <form onSubmit={submit} className="mx-auto mt-6 flex max-w-md gap-2">
            <div className="flex-1 text-left">
              <Input
                type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address" className="rounded-full border-white/20 bg-white/10 text-white placeholder:text-white/50"
                error={state === 'error' ? 'Please enter a valid email address.' : undefined}
              />
            </div>
            <Button type="submit" variant="orange"><Send className="h-4 w-4" /> Subscribe</Button>
          </form>
        )}
      </div>
    </section>
  )
}

export default function Home() {
  const { data: animals } = useAnimals()
  const { data: allBreeds } = useBreeds()
  return (
    <>
      <Hero />
      <TrustRow />
      <Categories
        dogCount={animals.filter(a => a.category === 'dog').length}
        catCount={animals.filter(a => a.category === 'cat').length}
        dogBreeds={allBreeds.filter(b => b.category === 'dog').length}
        catBreeds={allBreeds.filter(b => b.category === 'cat').length}
      />
      <AnimalRail title="Featured animals" sub="Hand-picked companions ready to meet their families." list={animals.filter(a => a.featured)} />
      <AnimalRail title="Bestsellers" sub="Our most-loved dogs and cats this season." list={animals.filter(a => a.bestseller).slice(0, 4)} />
      <AnimalRail title="Special offers" sub="Wonderful companions at reduced adoption pricing." list={animals.filter(a => (a.originalPrice ?? 0) > a.price).slice(0, 4)} />
      <PopularBreeds />
      <VetTrust />
      <Testimonials />
      <Newsletter />
    </>
  )
}
