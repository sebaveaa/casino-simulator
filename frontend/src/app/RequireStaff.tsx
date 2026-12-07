import { isStaff } from "@casino/shared";
import { Outlet } from "react-router";
import { useSession } from "../session";

export function RequireStaff() {
  const session = useSession();
  if (session && isStaff(session.user.role)) return <Outlet />;
  return (
    <section className="wallet">
      <h1>Acceso restringido</h1>
      <p>Esta sección está reservada para operadores y administradores.</p>
    </section>
  );
}
