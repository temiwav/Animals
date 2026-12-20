import { Suspense, lazy } from 'react'
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { ShopProvider } from '@/store/shop'
import { AuthProvider } from '@/contexts/AuthContext'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { Layout } from '@/components/layout/Layout'
import Home from '@/pages/Home'
import { Loader2 } from 'lucide-react'

// Route-level code splitting — storefront sections load on demand.
const Shop = lazy(() => import('@/pages/Shop'))
const Dogs = lazy(() => import('@/pages/Shop').then((m) => ({ default: m.Dogs })))
const Cats = lazy(() => import('@/pages/Shop').then((m) => ({ default: m.Cats })))
const Breeds = lazy(() => import('@/pages/Breeds'))
const BreedLanding = lazy(() => import('@/pages/Breeds').then((m) => ({ default: m.BreedLanding })))
const Offers = lazy(() => import('@/pages/Offers'))
const AnimalDetail = lazy(() => import('@/pages/AnimalDetail'))
const Wishlist = lazy(() => import('@/pages/Wishlist'))
const Cart = lazy(() => import('@/pages/Cart'))
const Checkout = lazy(() => import('@/pages/Checkout'))
const PaymentReturn = lazy(() => import('@/pages/PaymentReturn'))
const Account = lazy(() => import('@/pages/Account'))
const Orders = lazy(() => import('@/pages/Orders'))
const About = lazy(() => import('@/pages/Misc').then((m) => ({ default: m.About })))
const Contact = lazy(() => import('@/pages/Misc').then((m) => ({ default: m.Contact })))
const NotFound = lazy(() => import('@/pages/Misc').then((m) => ({ default: m.NotFound })))
const Login = lazy(() => import('@/pages/Auth').then((m) => ({ default: m.Login })))
const Register = lazy(() => import('@/pages/Auth').then((m) => ({ default: m.Register })))
const ForgotPassword = lazy(() => import('@/pages/Auth').then((m) => ({ default: m.ForgotPassword })))
const ResetPassword = lazy(() => import('@/pages/Auth').then((m) => ({ default: m.ResetPassword })))
const VerifyEmail = lazy(() => import('@/pages/Auth').then((m) => ({ default: m.VerifyEmail })))

const Fallback = (
  <div className="container-paw flex min-h-[40vh] items-center justify-center">
    <Loader2 className="h-7 w-7 animate-spin text-green" />
  </div>
)
const S = (el: React.ReactNode) => <Suspense fallback={Fallback}>{el}</Suspense>
const P = (el: React.ReactNode) => <ProtectedRoute>{S(el)}</ProtectedRoute>

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/shop', element: S(<Shop />) },
      { path: '/dogs', element: S(<Dogs />) },
      { path: '/cats', element: S(<Cats />) },
      { path: '/breeds', element: S(<Breeds />) },
      { path: '/breeds/:slug', element: S(<BreedLanding />) },
      { path: '/offers', element: S(<Offers />) },
      { path: '/animal/:id', element: S(<AnimalDetail />) },
      { path: '/wishlist', element: P(<Wishlist />) },
      { path: '/cart', element: S(<Cart />) },
      { path: '/checkout', element: P(<Checkout />) },
      { path: '/payment/return', element: P(<PaymentReturn />) },
      { path: '/login', element: S(<Login />) },
      { path: '/register', element: S(<Register />) },
      { path: '/forgot-password', element: S(<ForgotPassword />) },
      { path: '/reset-password', element: S(<ResetPassword />) },
      { path: '/verify-email', element: S(<VerifyEmail />) },
      { path: '/account', element: P(<Account />) },
      { path: '/orders', element: P(<Orders />) },
      { path: '/medical-records', element: <Navigate to="/account" replace /> },
      { path: '/about', element: S(<About />) },
      { path: '/contact', element: S(<Contact />) },
      { path: '*', element: S(<NotFound />) },
    ],
  },
])

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ShopProvider>
          <RouterProvider router={router} />
        </ShopProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
