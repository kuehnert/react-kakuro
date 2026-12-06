import { Link, NavLink, Route, Routes } from 'react-router';
import { useAuth } from './auth';
import Home from './pages/Home';
import Login from './pages/Login';
import Play from './pages/Play';
import PuzzleList from './pages/PuzzleList';
import Register from './pages/Register';

export default function App() {
  const { user, logout } = useAuth();
  const nav = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 ${isActive ? 'bg-slate-200 dark:bg-slate-800' : 'hover:bg-slate-100 dark:hover:bg-slate-900'}`;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:px-4">
          <Link to="/" className="mr-2 flex items-center gap-2 text-lg font-bold">
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            Kakuro
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <NavLink to="/" end className={nav}>
              Neu
            </NavLink>
            <NavLink to="/raetsel" className={nav}>
              Rätsel
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm">
            {user ? (
              <>
                <span className="hidden text-slate-600 sm:inline dark:text-slate-400">{user.name}</span>
                <button type="button" onClick={() => logout()} className="rounded-lg px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-900">
                  Abmelden
                </button>
              </>
            ) : (
              <NavLink to="/login" className={nav}>
                Anmelden
              </NavLink>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/raetsel" element={<PuzzleList />} />
          <Route path="/p/:hash" element={<Play />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registrieren" element={<Register />} />
          <Route
            path="*"
            element={
              <div className="p-8 text-center">
                Seite nicht gefunden. <Link to="/" className="text-indigo-600 underline">Startseite</Link>
              </div>
            }
          />
        </Routes>
      </main>
    </div>
  );
}
