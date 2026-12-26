import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router';
import { Layout } from './components/Layout';
import { Empty, Loading } from './components/ui';
import { ArticlePage } from './pages/ArticlePage';
import { ArticlesPage } from './pages/ArticlesPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { HomePage } from './pages/HomePage';
import {
  GalleriesPage,
  PartnersPage,
  PollsPage,
  QuizPage,
  QuizzesPage,
  SharedCollectionPage,
} from './pages/InteractivePages';
import { IssuePage, IssuesPage } from './pages/IssuePages';
import {
  CollectionsTab,
  CollectionTab,
  ForYouTab,
  MeLayout,
  NotificationsTab,
  SavedTab,
  SettingsTab,
  SubscriptionTab,
} from './pages/me/MePages';
import { SubscribePage } from './pages/SubscribePage';

/** Адмін-панель завантажується окремим файлом: читачам вона не потрібна. */
const AdminApp = lazy(() => import('./pages/admin/AdminApp'));

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    errorElement: <Empty title="Щось пішло не так. Оновіть сторінку" />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'articles', element: <ArticlesPage /> },
      { path: 'rubric/:rubric', element: <ArticlesPage /> },
      { path: 'article/:slug', element: <ArticlePage /> },
      { path: 'issues', element: <IssuesPage /> },
      { path: 'issue/:slug', element: <IssuePage /> },
      { path: 'galleries', element: <GalleriesPage /> },
      { path: 'polls', element: <PollsPage /> },
      { path: 'quizzes', element: <QuizzesPage /> },
      { path: 'quiz/:slug', element: <QuizPage /> },
      { path: 'partners', element: <PartnersPage /> },
      { path: 'subscribe', element: <SubscribePage /> },
      { path: 'collection/:code', element: <SharedCollectionPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      {
        path: 'me',
        element: <MeLayout />,
        children: [
          { index: true, element: <ForYouTab /> },
          { path: 'saved', element: <SavedTab /> },
          { path: 'collections', element: <CollectionsTab /> },
          { path: 'collections/:id', element: <CollectionTab /> },
          { path: 'notifications', element: <NotificationsTab /> },
          { path: 'subscription', element: <SubscriptionTab /> },
          { path: 'settings', element: <SettingsTab /> },
        ],
      },
      { path: '*', element: <Empty title="Такої сторінки немає" /> },
    ],
  },
  {
    path: '/admin/*',
    element: (
      <Suspense fallback={<Loading />}>
        <AdminApp />
      </Suspense>
    ),
  },
]);
