"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  buildLoginRedirectPath,
  isPublicAuthRoute,
} from "@/lib/auth-routes";

/** Client-side session guard that redirects unauthenticated users to /login. */
export function AuthGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = isPublicAuthRoute(pathname);

  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    function redirectToLogin() {
      const search =
        typeof window !== "undefined" ? window.location.search : "";
      router.replace(buildLoginRedirectPath(pathname, search));
    }

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!active) return;

      if (user) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
        if (!isPublic) {
          redirectToLogin();
        }
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      if (session?.user) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
        if (!isPublic) {
          redirectToLogin();
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [isPublic, pathname, router]);

  if (!isPublic && !isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
