"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  buildLoginRedirectPath,
  isPublicAuthRoute,
} from "@/lib/auth-routes";

function AuthSessionWatcher() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (isPublicAuthRoute(pathname)) return;

    let active = true;
    const supabase = createClient();

    function redirectToLogin() {
      const search =
        typeof window !== "undefined" ? window.location.search : "";
      router.replace(buildLoginRedirectPath(pathname, search));
    }

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (active && !user) {
        redirectToLogin();
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && !session?.user) {
        redirectToLogin();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [pathname, router]);

  return null;
}

/** Client-side session guard that redirects unauthenticated users to /login. */
export function AuthGuard({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <AuthSessionWatcher />
      </Suspense>
      {children}
    </>
  );
}
