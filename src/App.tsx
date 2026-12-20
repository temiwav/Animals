import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { ShopProvider } from '@/store/shop'
import { AuthProvider } from '@/contexts/AuthContext'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { Layout } from '@/components/layout/Layout'
import Home from '@/pages/Home'
import Shop, { Dogs, Cats } from '@/pages/Shop'
import Breeds, { BreedLanding } from '@/pages/Breeds'
import Offers from '@/pages/Offers'
import AnimalDetail from '@/pages/AnimalDetail'
import Wishlist from '@/pages/Wishlist'
import Cart from '@/pages/Cart'
import Checkout from '@/pages/Checkout'
import { Login, Register, ForgotPassword, ResetPassword, VerifyEmail } from '@/pages/Auth'
import Account from '@/pages/Account'
import Orders from '@/pages/Orders'
import { About, Contact, NotFound } from '@/pages/Misc'

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/shop', element: <Shop /> },
      { path: '/dogs', element: <Dogs /> },
      { path: '/cats', element: <Cats /> },
      { path: '/breeds', element: <Breeds /> },
      { path: '/breeds/:slug', element: <BreedLanding /> },
      { path: '/offers', element: <Offers /> },
      { path: '/animal/:id', element: <AnimalDetail /> },
      { path: '/wishlist', element: <ProtectedRoute><Wishlist /></ProtectedRoute> },
      { path: '/cart', element: <Cart /> },
      { path: '/checkout', element: <ProtectedRoute><Checkout /></ProtectedRoute> },
      { path: '/login', element: <Login /> },
      { path: '/register', element: <Register /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
      { path: '/verify-email', element: <VerifyEmail /> },
      { path: '/account', element: <ProtectedRoute><Account /></ProtectedRoute> },
      { path: '/orders', element: <ProtectedRoute><Orders /></ProtectedRoute> },
      { path: '/medical-records', element: <Navigate to="/account" replace /> },
      { path: '/about', element: <About /> },
      { path: '/contact', element: <Contact /> },
      { path: '*', element: <NotFound /> },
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
