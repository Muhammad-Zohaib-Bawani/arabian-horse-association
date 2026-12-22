import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import './index.css'
import { canonical } from './lib'
import { BackToTop, Footer, Header } from './components/Shell'
import Palette from './components/Palette'
import Viewer from './components/Viewer'
import Loader from './components/Loader'
import Home from './pages/Home'
import ContentPage from './pages/ContentPage'
import { AccountLayout, AccountOverview, EventMembershipPage, MembershipPage, MembershipSuccessPage, OfficialsPage, ProgramsPage, ShowsPage, StatementPage, UpdateAccountPage } from './pages/Account'
import { FoalRegistrationPage, SignRequestPage } from './pages/FoalRegistration'
import { DataSourcePage, DataSourceSearchPage, DataSourceSuccessPage, HorseRecordPage } from './pages/DataSource'
import { TransferDetailPage, TransferPage, TransfersPage } from './pages/Transfer'
import { TransferOfferPage } from './pages/TransferHandoff'
import { CreateAccountPage, PasswordHelpPage, SetPasswordPage, SignInPage } from './pages/Auth'
import { CalendarPage, ClubsPage, ContactPage, DocumentsPage, SearchPage, StaffPage } from './pages/Tools'

const tools = new Set(['/calendar', '/contact', '/staff', '/documents', '/search'])

function Content() {
  const { pathname, hash, search } = useLocation()
  const route = canonical(pathname)
  if (route !== pathname) return <Navigate replace to={route + search + hash} />
  return <ContentPage key={route} route={route} />
}

function App() {
  const { pathname, hash } = useLocation(), type = useNavigationType()
  useEffect(() => { if (!hash && type !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname, hash, type])
  const youth = pathname === '/youth' || pathname.startsWith('/youth/') || pathname.startsWith('/discover/video/youth')
  return (
    <div data-theme={youth ? 'youth' : undefined}>
      <a href="#main" className="sr-only z-[60] bg-white p-3 focus:not-sr-only focus:fixed">Skip to content</a>
      <Header />
      <main id="main" className="min-h-[60vh]">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/staff" element={<StaffPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/login" element={<SignInPage />} />
          <Route path="/login/create-account" element={<CreateAccountPage />} />
          <Route path="/login/password-help" element={<PasswordHelpPage />} />
          <Route path="/login/set-password" element={<SetPasswordPage />} />
          <Route path="/account" element={<AccountLayout />}>
            <Route index element={<AccountOverview />} />
            <Route path="membership" element={<MembershipPage />} />
            <Route path="membership/success" element={<MembershipSuccessPage />} />
            <Route path="statement" element={<StatementPage />} />
            <Route path="update" element={<UpdateAccountPage />} />
            <Route path="datasource" element={<DataSourcePage />} />
            <Route path="datasource/success" element={<DataSourceSuccessPage />} />
            <Route path="datasource/search" element={<DataSourceSearchPage />} />
            <Route path="datasource/horse/:reg" element={<HorseRecordPage />} />
            <Route path="transfer" element={<TransferPage />} />
            <Route path="transfers" element={<TransfersPage />} />
            <Route path="transfers/:id" element={<TransferDetailPage />} />
            <Route path="shows" element={<ShowsPage />} />
            <Route path="event-membership" element={<EventMembershipPage />} />
            <Route path="programs" element={<ProgramsPage />} />
            <Route path="foal-registration" element={<FoalRegistrationPage />} />
            <Route path="officials" element={<OfficialsPage />} />
          </Route>
          <Route path="/sign/:id" element={<SignRequestPage />} />
          <Route path="/transfer-offer/:id" element={<TransferOfferPage />} />
          <Route path="/clubs/:region" element={<ClubsPage />} />
          <Route path="*" element={tools.has(pathname.replace(/\/+$/, '')) ? <Navigate replace to={pathname.replace(/\/+$/, '')} /> : <Content />} />
        </Routes>
      </main>
      <Footer />
      <BackToTop />
      <Palette />
      <Viewer />
      <Loader />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>)
