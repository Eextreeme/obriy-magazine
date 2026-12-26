import '../../styles/admin.css';
import { Route, Routes } from 'react-router';
import { Empty } from '../../components/ui';
import { AdminLayout, OverviewPage } from './AdminLayout';
import { ArticleEditorPage, ArticlesAdmin } from './ArticlesAdmin';
import { CampaignsAdmin, CategoriesAdmin, OffersAdmin, PartnersAdmin, PlansAdmin } from './Dictionary';
import { InteractiveAdmin, PollEditorPage, QuizEditorPage } from './InteractiveAdmin';
import { IssueEditorPage, IssuesAdmin } from './IssuesAdmin';
import { CommentsAdmin, EmailsAdmin, ReportsAdmin, UsersAdmin } from './ManagementPages';

export default function AdminApp() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="articles" element={<ArticlesAdmin />} />
        <Route path="articles/new" element={<ArticleEditorPage />} />
        <Route path="articles/:id" element={<ArticleEditorPage />} />
        <Route path="issues" element={<IssuesAdmin />} />
        <Route path="issues/new" element={<IssueEditorPage />} />
        <Route path="issues/:id" element={<IssueEditorPage />} />
        <Route path="interactive" element={<InteractiveAdmin />} />
        <Route path="polls/new" element={<PollEditorPage />} />
        <Route path="quizzes/new" element={<QuizEditorPage />} />
        <Route path="comments" element={<CommentsAdmin />} />
        <Route path="reports" element={<ReportsAdmin />} />
        <Route path="categories" element={<CategoriesAdmin />} />
        <Route path="plans" element={<PlansAdmin />} />
        <Route path="partners" element={<PartnersAdmin />} />
        <Route path="campaigns" element={<CampaignsAdmin />} />
        <Route path="offers" element={<OffersAdmin />} />
        <Route path="users" element={<UsersAdmin />} />
        <Route path="emails" element={<EmailsAdmin />} />
        <Route path="*" element={<Empty title="Такої сторінки немає" />} />
      </Route>
    </Routes>
  );
}
