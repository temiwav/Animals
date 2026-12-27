import { useState } from 'react'
import { NavLink, Outlet, Link, Navigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, PawPrint, Dna, FolderTree, Stethoscope, Users, Package,
  CreditCard, Truck, Tag, Star, Settings, ShieldCheck, ScrollText, Menu, X, Store,
  Images, BarChart3, Plug,
} from 'lucide-react'
import { useAuth, type StaffRole } from '@/contexts/AuthContext'
import { callApi } from '@/services/api'
import { Logo } from '@/components/Logo'
import { cn } from '@/lib/utils'

interface NavItem { to: string; label: string; icon: typeof Package; roles: StaffRole[] }

const ALL: StaffRole[] = ['superAdmin', 'storeManager', 'veterinarian', 'orderManager', 'financeManager', 'deliveryManager', 'supportAgent']
const NAV: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, roles: ALL },
  { to: '/admin/animals', label: 'Animals', icon: PawPrint, roles: ['superAdmin', 'storeManager', 'veterinarian'] },
  { to: '/admin/breeds', label: 'Breeds', icon: Dna, roles: ['superAdmin', 'storeManager'] },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree, roles: ['superAdmin', 'storeManager'] },
  { to: '/admin/media', label: 'Media Library', icon: Images, roles: ['superAdmin', 'storeManager', 'veterinarian'] },
  { to: '/admin/medical', label: 'Medical Records', icon: Stethoscope, roles: ['superAdmin', 'storeManager', 'veterinarian'] },
  { to: '/admin/customers', label: 'Customers', icon: Users, roles: ['superAdmin', 'storeManager', 'orderManager', 'supportAgent'] },
  { to: '/admin/orders', label: 'Orders', icon: Package, roles: ['superAdmin', 'storeManager', 'orderManager', 'financeManager', 'deliveryManager'] },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard, roles: ['superAdmin', 'financeManager'] },
  { to: '/admin/deliveries', label: 'Deliveries', icon: Truck, roles: ['superAdmin', 'deliveryManager', 'orderManager'] },
  { to: '/admin/promotions', label: 'Promotions', icon: Tag, roles: ['superAdmin', 'storeManager'] },
  { to: '/admin/reviews', label: 'Reviews', icon: Star, roles: ALL },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3, roles: ['superAdmin', 'financeManager', 'storeManager'] },
  { to: '/admin/integrations', label: 'Integrations', icon: Plug, roles: ['superAdmin'] },
  { to: '/admin/settings', label: 'Business Settings', icon: Settings, roles: ['superAdmin'] },
  { to: '/admin/staff', label: 'Admin Users', icon: ShieldCheck, roles: ['superAdmin'] },
  { to: '/admin/activity', label: 'Activity Logs', icon: ScrollText, roles: ALL },
]

export default function AdminLayout() {
  const { loading, user, hasRole, claims } = useAuth()
  const [open, setOpen] = useState(false)
  const [diag, setDiag] = useState<string | null>(null)
  const [diagBusy, setDiagBusy] = useState(false)
  const location = useLocation()
  const checkBackend = async () => {
    setDiagBusy(true)
    try {
      const r = await callApi<Record<string, never>, { uid: string; email: string; roles: string[]; rolesLookupError: string | null }>('whoami', {})
      setDiag(JSON.stringify(r, null, 2))
    } catch (e) { setDiag(`Backend call failed: ${(e as Error).message}`) }
    finally { setDiagBusy(false) }
  }
  const items = NAV.filter((n) => hasRole(n.roles))
  const roleList = Object.entries(claims).filter(([, v]) => v === true).map(([k]) => k)

  if (loading) return <div className="container-paw py-20 text-center text-ink/55">Loading…</div>
  // Signed-out visitors go to login and return here after authenticating.
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  // Admin area is superAdmin-only — staff/customer accounts are denied.
  if (!hasRole('superAdmin')) {
    return (
      <div className="container-paw max-w-lg py-20 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-ink/30" />
        <h1 className="font-display mt-4 text-2xl font-semibold">Administrator access required</h1>
        <p className="mt-2 text-sm text-ink/55">This area is restricted to the verified PawMart administrator account.</p>
        <p className="mt-2 break-all text-xs text-ink/40">uid: {user?.id} · frontend roles: {roleList.join(', ') || 'none'}</p>
        <div className="mt-4 flex items-center justify-center gap-3">
          <Link to="/" className="btn-pill inline-block bg-green text-white">Back to storefront</Link>
          <button onClick={checkBackend} className="btn-pill inline-block bg-ink/10 text-ink" disabled={diagBusy}>
            {diagBusy ? 'Checking…' : 'Check backend roles'}
          </button>
        </div>
        {diag && <pre className="mt-4 overflow-x-auto rounded-xl bg-ink/5 p-3 text-left text-xs">{diag}</pre>}
      </div>
    )
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between p-4">
        <Link to="/"><Logo /></Link>
        <button className="lg:hidden" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/admin'} onClick={() => setOpen(false)}
            className={({ isActive }) => cn('flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition',
              isActive ? 'bg-green text-white' : 'text-ink/70 hover:bg-beige hover:text-ink')}>
            <Icon className="h-4 w-4 shrink-0" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-ink/10 p-4 text-xs text-ink/50">
        Roles: {roleList.join(', ') || '—'}
        <Link to="/" className="mt-2 flex items-center gap-1.5 text-green"><Store className="h-3.5 w-3.5" /> Storefront</Link>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-beige/40">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-ink/10 bg-white px-4 py-3 lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Open admin menu"><Menu className="h-5 w-5" /></button>
        <span className="font-display font-semibold">PawMart Admin</span>
      </header>
      <div className="lg:grid lg:grid-cols-[240px_1fr]">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-ink/10 bg-white lg:block">{sidebar}</aside>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-64 bg-white">{sidebar}</aside>
          </div>
        )}
        <main className="min-w-0 p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  )
}
