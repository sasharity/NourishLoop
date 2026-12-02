"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function OfflinePage() {
  useEffect(() => {
    function handleOnline() {
      window.location.reload();
    }

    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f8f2]">
      <header className="site-header">
        <Link href="/" className="brand">
          <span className="brand-mark">N</span>
          <span>Nourish Loop</span>
        </Link>
      </header>

      <main className="grid flex-1 place-items-center px-4 py-8">
        <section
          className="w-full max-w-md rounded-2xl border border-[#d4d9d0] bg-white px-7 py-9 text-center shadow-sm"
          role="status"
          aria-live="polite"
        >
          <div
            className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-[#e4f2e8] text-[#194c3b]"
            aria-hidden="true"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="2" y1="2" x2="22" y2="22" />
              <path d="M8.5 16.5a5 5 0 0 1 7 0" />
              <path d="M2 8.82a15 15 0 0 1 4.17-2.65" />
              <path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76" />
              <path d="M16.85 11.25a10 10 0 0 1 2.22 1.68" />
              <path d="M5 12.86a10 10 0 0 1 5.17-2.89" />
              <line x1="12" y1="20" x2="12.01" y2="20" />
            </svg>
          </div>

          <span className="eyebrow">CONNECTION LOST</span>
          <h1 className="mb-3 text-3xl font-medium text-[#194c3b]">
            You&apos;re offline
          </h1>
          <p className="mb-6 text-sm leading-relaxed text-[#3d5245]">
            Nourish Loop needs an internet connection to load this page. Check
            your Wi-Fi or mobile data and try again.
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full rounded-xl bg-[#194c3b] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#123c30]"
          >
            Try Again
          </button>

          <p className="mt-4 mb-0 text-xs text-[#3d5245]">
            This page will automatically reload when you&apos;re back online.
          </p>
        </section>
      </main>
    </div>
  );
}
