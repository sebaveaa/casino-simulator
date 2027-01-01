import { isStaff } from "@casino/shared";
import { useCallback, useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { clearMockStorage, useApi } from "../api";
import { useSession, useSessionStore } from "../session";
import { CoinIcon, DieIcon } from "./icons";
import { BALANCE_LOADING, useBalance } from "./useBalance";

const ROUTE_TITLES: Record<string, string> = {
  "/": "Casino Cloud",
  "/login": "Iniciar sesión · Casino Cloud",
  "/register": "Crear cuenta · Casino Cloud",
  "/wallet": "Billetera · Casino Cloud",
  "/verify": "Verificador · Casino Cloud",
  "/games/roulette": "Ruleta · Casino Cloud",
  "/games/races": "Carreras · Casino Cloud",
  "/games/mini": "Minijuegos · Casino Cloud",
  "/games/mini/chicken-road": "Cruza la Calle · Casino Cloud",
  "/games/mini/dino-crash": "Guacharasaurio · Casino Cloud",
  "/games/mini/aviator": "Despegue · Casino Cloud",
  "/games/blackjack": "Blackjack · Casino Cloud",
};

function titleForPath(pathname: string): string {
  if (pathname.startsWith("/admin")) return "Operaciones · Casino Cloud";
  return ROUTE_TITLES[pathname] ?? "Casino Cloud";
}

function BalanceChip() {
  const balance = useBalance();
  return (
    <Link to="/wallet" className="balance-chip" aria-label={`Billetera: ${balance} créditos`}>
      <CoinIcon />
      <strong className="amount" data-loading={balance === BALANCE_LOADING || undefined}>
        {balance}
      </strong>
      <span className="balance-label">créditos</span>
    </Link>
  );
}

function SessionControls() {
  const session = useSession();
  const store = useSessionStore();
  const navigate = useNavigate();

  if (!session) {
    return (
      <>
        <Link to="/register" className="button button-secondary">
          Crear cuenta
        </Link>
        <Link to="/login" className="button">
          Iniciar sesión
        </Link>
      </>
    );
  }
  return (
    <>
      <BalanceChip />
      <span className="session-email">{session.user.email}</span>
      <button
        type="button"
        className="button button-secondary"
        onClick={async () => {
          // Leave first: clearing while on a guarded page would redirect to the login screen.
          await navigate("/");
          store.clear();
        }}
      >
        Cerrar sesión
      </button>
    </>
  );
}

const PRIMARY_GAMES = [
  { to: "/games/roulette", label: "Ruleta" },
  { to: "/games/races", label: "Carreras de animales" },
  { to: "/games/blackjack", label: "Blackjack" },
];

const MINI_GAMES = [
  { to: "/games/mini", label: "Ver todos" },
  { to: "/games/mini/chicken-road", label: "Cruza la Calle" },
  { to: "/games/mini/dino-crash", label: "Guacharasaurio" },
  { to: "/games/mini/aviator", label: "Despegue" },
];

/** Layout shared by every page: header, navigation, session controls and footer. */
export function Shell() {
  const api = useApi();
  const session = useSession();
  const store = useSessionStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const gamesMenuRef = useRef<HTMLDetailsElement>(null);
  const subGamesRef = useRef<HTMLDetailsElement>(null);

  const closeMenus = useCallback(() => {
    if (gamesMenuRef.current) gamesMenuRef.current.open = false;
    if (subGamesRef.current) subGamesRef.current.open = false;
  }, []);

  useEffect(() => {
    document.title = titleForPath(pathname);
    closeMenus();
  }, [pathname, closeMenus]);

  useEffect(() => {
    function handleMouseDown(event: MouseEvent) {
      if (
        gamesMenuRef.current?.open &&
        event.target instanceof Node &&
        !gamesMenuRef.current.contains(event.target)
      ) {
        closeMenus();
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && gamesMenuRef.current?.open) {
        closeMenus();
      }
    }
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeMenus]);

  async function resetDemo() {
    clearMockStorage();
    await navigate("/");
    store.clear();
    window.location.reload();
  }

  return (
    <div className="shell">
      <a href="#main-content" className="skip-link">
        Saltar al contenido
      </a>
      <header className="site-header">
        <Link to="/" className="brand">
          <DieIcon />
          casino cloud
        </Link>
        <nav aria-label="Principal">
          <NavLink to="/" end>
            Inicio
          </NavLink>
          <details className="nav-games" ref={gamesMenuRef}>
            <summary>Juegos</summary>
            <ul className="nav-games-menu">
              {PRIMARY_GAMES.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} onClick={closeMenus}>
                    {item.label}
                  </Link>
                </li>
              ))}
              <li className="nav-games-group">
                <details className="nav-subgames" ref={subGamesRef}>
                  <summary>Minijuegos</summary>
                  <ul className="nav-subgames-list">
                    {MINI_GAMES.map((item) => (
                      <li key={item.to}>
                        <Link to={item.to} onClick={closeMenus}>
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            </ul>
          </details>
          <NavLink to="/verify">Verificador</NavLink>
          {session && <NavLink to="/wallet">Billetera</NavLink>}
          {session && isStaff(session.user.role) && <NavLink to="/admin">Operaciones</NavLink>}
        </nav>
        <div className="header-end">
          <SessionControls />
        </div>
      </header>
      <main id="main-content">
        <Outlet />
      </main>
      <footer className="site-footer">
        <DieIcon size={28} />
        <p>Solo créditos ficticios. No hay dinero real en juego.</p>
        {api.isDemo && (
          <div className="demo-footer-meta">
            <span className="demo-pill">Modo demo local</span>
            {session && (
              <button type="button" className="demo-reset-btn" onClick={() => void resetDemo()}>
                Reiniciar demo
              </button>
            )}
          </div>
        )}
      </footer>
    </div>
  );
}
