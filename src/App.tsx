import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { IndexLoader } from './lib/data';
import { Layout } from './components/Layout';
import { ErrorBox, Loading } from './components/ui';
import Home from './pages/Home';
import BeforeMatch from './pages/BeforeMatch';
import AfterMatch from './pages/AfterMatch';
import Report from './pages/Report';
import Methodology from './pages/Methodology';
import DemoGuide from './pages/DemoGuide';

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <IndexLoader fallback={(s) => (s.error ? <ErrorBox message={s.error} onRetry={s.retry} /> : <Loading what="Cold Read" />)}>
        {() => (
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="before" element={<BeforeMatch />} />
              <Route path="after" element={<AfterMatch />} />
              <Route path="report" element={<Report />} />
              <Route path="methodology" element={<Methodology />} />
              <Route path="track-record" element={<ToTrack />} />
              <Route path="demo" element={<DemoGuide />} />
              <Route path="*" element={<Home />} />
            </Route>
          </Routes>
        )}
      </IndexLoader>
    </BrowserRouter>
  );
}

/** Old Track record links land on its section in Method, keeping ?state= and other query values. */
function ToTrack() {
  const { search } = useLocation();
  return <Navigate to={`/methodology${search}#track`} replace />;
}
