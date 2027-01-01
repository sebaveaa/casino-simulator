import type { RouteObject } from "react-router";
import { AviatorPage } from "../pages/AviatorPage";
import { BlackjackPage } from "../pages/BlackjackPage";
import { ActivityDetailPage } from "../pages/backoffice/Activity";
import { BackofficePage } from "../pages/backoffice/BackofficePage";
import { RoundDetailPage } from "../pages/backoffice/Operations";
import { ChickenRoadPage } from "../pages/ChickenRoadPage";
import { DinoCrashPage } from "../pages/DinoCrashPage";
import { LobbyPage } from "../pages/LobbyPage";
import { LoginPage } from "../pages/LoginPage";
import { MiniGamesPage } from "../pages/MiniGamesPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { RacesPage } from "../pages/RacesPage";
import { RegisterPage } from "../pages/RegisterPage";
import { RoulettePage } from "../pages/RoulettePage";
import { VerifyPage } from "../pages/VerifyPage";
import { WalletPage } from "../pages/WalletPage";
import { RouteErrorFallback } from "./ErrorBoundary";
import { RequireSession } from "./RequireSession";
import { RequireStaff } from "./RequireStaff";
import { Shell } from "./Shell";

/** Route table of the app; tests feed it to `createMemoryRouter`. */
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Shell />,
    errorElement: <RouteErrorFallback />,
    children: [
      { index: true, element: <LobbyPage /> },
      { path: "login", element: <LoginPage /> },
      { path: "register", element: <RegisterPage /> },
      { path: "games/mini", element: <MiniGamesPage /> },
      { path: "verify", element: <VerifyPage /> },
      {
        element: <RequireSession />,
        children: [
          {
            path: "admin",
            element: <RequireStaff />,
            children: [
              { index: true, element: <BackofficePage /> },
              { path: "activity/:id", element: <ActivityDetailPage /> },
              { path: "rounds/:id", element: <RoundDetailPage /> },
            ],
          },
          { path: "wallet", element: <WalletPage /> },
          { path: "games/roulette", element: <RoulettePage /> },
          { path: "games/races", element: <RacesPage /> },
          { path: "games/mini/chicken-road", element: <ChickenRoadPage /> },
          { path: "games/blackjack", element: <BlackjackPage /> },
          { path: "games/mini/dino-crash", element: <DinoCrashPage /> },
          { path: "games/mini/aviator", element: <AviatorPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
