import { Link, Route, Routes, useLocation } from "react-router-dom";

import { DashboardPage } from "./pages/DashboardPage";
import { DocumentPage } from "./pages/DocumentPage";

export default function App() {
  const location = useLocation();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Resume Assignment</p>
          <h1>Document Processing Workflow</h1>
        </div>
        <nav className="nav">
          <Link className={location.pathname === "/" ? "active" : ""} to="/">
            Dashboard
          </Link>
        </nav>
      </header>

      <main className="content">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/documents/:documentId" element={<DocumentPage />} />
        </Routes>
      </main>
    </div>
  );
}
