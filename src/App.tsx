import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { ShopProvider } from '@/store/shop'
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
      { path: '/wishlist', element: <Wishlist /> },
      { path: '/cart', element: <Cart /> },
      { path: '/checkout', element: <Checkout /> },
      { path: '/login', element: <Login /> },
      { path: '/register', element: <Register /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
      { path: '/verify-email', element: <VerifyEmail /> },
      { path: '/account', element: <Account /> },
      { path: '/orders', element: <Orders /> },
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
      <ShopProvider>
        <RouterProvider router={router} />
      </ShopProvider>
    </QueryClientProvider>
  )
}
