export const PUBLIC_AUTH_ROUTES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/offline",
] as const;

const AUTH_ENTRY_ROUTES = ["/login", "/signup", "/forgot-password"] as const;

function matchesRoute(pathname: string, routes: readonly string[]): boolean {
  return routes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

/** Returns true for routes accessible without an active session. */
export function isPublicAuthRoute(pathname: string): boolean {
  return matchesRoute(pathname, PUBLIC_AUTH_ROUTES);
}

/** Returns true for auth pages that signed-in users should be redirected away from. */
export function isAuthEntryRoute(pathname: string): boolean {
  return matchesRoute(pathname, AUTH_ENTRY_ROUTES);
}

/** Prevents open redirects by allowing only relative app paths. */
export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/";
  }
  return next;
}

/** Builds the /login redirect path, preserving the requested destination when useful. */
export function buildLoginRedirectPath(pathname: string, search = ""): string {
  const fullPath = `${pathname}${search}`;
  if (!fullPath || fullPath === "/") {
    return "/login";
  }
  return `/login?next=${encodeURIComponent(fullPath)}`;
}
