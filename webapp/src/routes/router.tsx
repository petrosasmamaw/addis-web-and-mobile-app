import { lazy } from 'react';
import { createBrowserRouter } from 'react-router';
import { GuestOnly, RequireAuth, RequireRole } from './guards';
import { AdminLayout, AuthLayout, DashboardLayout, PublicLayout, RootLayout } from './layouts';
import { NotFoundPage } from './NotFoundPage';
import { LoginPage, RegisterPage } from '@/features/auth/pages';
import { useAuth } from '@/features/auth/hooks';
import { HomePage } from '@/features/catalog/pages/HomePage';
import { ListingPage } from '@/features/catalog/pages/ListingPage';
import { ShopPage } from '@/features/catalog/pages/ShopPage';
import { AdminPaymentsPage, PaymentPage } from '@/features/billing/pages';
import { RequireApproved } from '@/features/dashboard/common';
import { DirectoryPage, ElectricianPage } from '@/features/electricians/pages';
import { FavoritesPage } from '@/features/favorites/FavoritesPage';
import { ProductPage } from '@/features/product/ProductPage';

const shop = () => import('@/features/shop-dashboard/pages');
const el = () => import('@/features/electrician-dashboard/pages');
const adm = () => import('@/features/admin/pages');
const AccountPage = lazy(() =>
  import('@/features/account/AccountPage').then((m) => ({ default: m.AccountPage })),
);
const ProductFormPage = lazy(() =>
  import('@/features/shop-dashboard/ProductForm').then((m) => ({ default: m.ProductFormPage })),
);
const ShopOverviewPage = lazy(() => shop().then((m) => ({ default: m.ShopOverviewPage })));
const ShopProductsPage = lazy(() => shop().then((m) => ({ default: m.ShopProductsPage })));
const ShopStatsPage = lazy(() => shop().then((m) => ({ default: m.ShopStatsPage })));
const ShopProfilePage = lazy(() => shop().then((m) => ({ default: m.ShopProfilePage })));
const ElectricianOverviewPage = lazy(() =>
  el().then((m) => ({ default: m.ElectricianOverviewPage })),
);
const ElectricianProfilePage = lazy(() =>
  el().then((m) => ({ default: m.ElectricianProfilePage })),
);
const AdminDashboardPage = lazy(() => adm().then((m) => ({ default: m.AdminDashboardPage })));
const ApprovalsPage = lazy(() => adm().then((m) => ({ default: m.ApprovalsPage })));
const AdminShopsPage = lazy(() => adm().then((m) => ({ default: m.ShopsPage })));
const AdminElectriciansPage = lazy(() => adm().then((m) => ({ default: m.ElectriciansPage })));
const AdminProductsPage = lazy(() => adm().then((m) => ({ default: m.AdminProductsPage })));
const UsersPage = lazy(() => adm().then((m) => ({ default: m.UsersPage })));
const CategoriesPage = lazy(() => adm().then((m) => ({ default: m.CategoriesPage })));
const SkillsPage = lazy(() => adm().then((m) => ({ default: m.SkillsPage })));
const AuditPage = lazy(() => adm().then((m) => ({ default: m.AuditPage })));

/** /dashboard index: the overview for the signed-in role. */
function DashboardHome() {
  const { user } = useAuth();
  return user?.role === 'electrician' ? <ElectricianOverviewPage /> : <ShopOverviewPage />;
}

const shopOnly = (el: React.ReactNode) => <RequireRole roles={['shop']}>{el}</RequireRole>;

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'products', element: <ListingPage /> },
          { path: 'products/:slug', element: <ProductPage /> },
          { path: 'shops/:slug', element: <ShopPage /> },
          { path: 'electricians', element: <DirectoryPage /> },
          { path: 'electricians/:id', element: <ElectricianPage /> },
          {
            path: 'favorites',
            element: (
              <RequireAuth>
                <FavoritesPage />
              </RequireAuth>
            ),
          },
          {
            path: 'account',
            element: (
              <RequireAuth>
                <AccountPage />
              </RequireAuth>
            ),
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          {
            path: 'login',
            element: (
              <GuestOnly>
                <LoginPage />
              </GuestOnly>
            ),
          },
          {
            path: 'register',
            element: (
              <GuestOnly>
                <RegisterPage />
              </GuestOnly>
            ),
          },
        ],
      },
      {
        path: 'dashboard',
        element: (
          <RequireRole roles={['shop', 'electrician']}>
            <DashboardLayout />
          </RequireRole>
        ),
        children: [
          { index: true, element: <DashboardHome /> },
          { path: 'account', element: <AccountPage /> },
          { path: 'payment', element: <PaymentPage /> },
          {
            path: 'profile',
            element: (
              <RequireRole roles={['electrician']}>
                <ElectricianProfilePage />
              </RequireRole>
            ),
          },
          { path: 'products', element: shopOnly(<ShopProductsPage />) },
          {
            path: 'products/new',
            element: shopOnly(
              <RequireApproved>
                <ProductFormPage />
              </RequireApproved>,
            ),
          },
          {
            path: 'products/:id/edit',
            element: shopOnly(
              <RequireApproved>
                <ProductFormPage />
              </RequireApproved>,
            ),
          },
          { path: 'stats', element: shopOnly(<ShopStatsPage />) },
          { path: 'shop', element: shopOnly(<ShopProfilePage />) },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        path: 'admin',
        element: (
          <RequireRole roles={['super_admin']}>
            <AdminLayout />
          </RequireRole>
        ),
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: 'approvals', element: <ApprovalsPage /> },
          { path: 'payments', element: <AdminPaymentsPage /> },
          { path: 'shops', element: <AdminShopsPage /> },
          { path: 'electricians', element: <AdminElectriciansPage /> },
          { path: 'products', element: <AdminProductsPage /> },
          { path: 'users', element: <UsersPage /> },
          { path: 'categories', element: <CategoriesPage /> },
          { path: 'skills', element: <SkillsPage /> },
          { path: 'audit', element: <AuditPage /> },
          { path: 'account', element: <AccountPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
