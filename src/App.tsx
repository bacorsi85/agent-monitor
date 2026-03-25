import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Dashboard } from './components/Dashboard';
import TableOrderProject from './pages/TableOrderProject';
import SquadStructure from './pages/SquadStructure';
import './App.css';

function AppLayout() {
  const location = useLocation();
  
  return (
    <div className="app-layout">
      <nav className="app-nav">
        <div className="nav-content">
          <h1 className="nav-title">🤖 Agent Monitor</h1>
          <div className="nav-links">
            <Link
              to="/"
              className={location.pathname === '/' ? 'nav-link active' : 'nav-link'}
            >
              Dashboard
            </Link>
            <Link
              to="/projects/tableorder"
              className={location.pathname === '/projects/tableorder' ? 'nav-link active' : 'nav-link'}
            >
              TableOrder Project
            </Link>
            <Link
              to="/squad-structure"
              className={location.pathname === '/squad-structure' ? 'nav-link active' : 'nav-link'}
            >
              Squad Structure
            </Link>
          </div>
        </div>
      </nav>
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/projects/tableorder" element={<TableOrderProject />} />
          <Route path="/squad-structure" element={<SquadStructure />} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}

export default App;
