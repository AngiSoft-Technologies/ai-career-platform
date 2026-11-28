"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import {
  Menu,
  X,
  Compass,
  BookOpen,
} from "lucide-react";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { CDN_URL } from "@/lib/cdn";

const NAV_LINKS = [
  { href: "/opportunities", label: "Browse jobs", icon: Compass },
  { href: "/guides", label: "Career guides", icon: BookOpen },
];

function linkIsActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MarketingNav() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <>
      <header className={clsx("mk-nav", scrolled && "mk-nav--scrolled")}>
        <div className="mk-nav__inner">
          <Link href="/" className="mk-nav__logo" aria-label="MboQara — Home">
            <img src={`${CDN_URL}/brand/logo-wordmark-light.png`} alt="" width={128} height={36} loading="eager" />
          </Link>

          <nav className="mk-nav__primary" aria-label="Primary">
            <ul className="mk-nav__list">
              {NAV_LINKS.map((item) => (
                <li key={item.href} className="mk-nav__item">
                  <Link
                    href={item.href}
                    className={clsx("mk-nav__link", linkIsActive(pathname, item.href) && "is-active")}
                    aria-current={linkIsActive(pathname, item.href) ? "page" : undefined}
                  >
                    <item.icon className="mk-nav__icon" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mk-nav__actions">
            <div className="mk-nav__auth">
              <Link href="/login" className="mk-btn mk-btn--ghost">
                Sign in
              </Link>
              <Link href="/signup" className="mk-btn mk-btn--primary">
                Create account
              </Link>
            </div>

            <button
              className="mk-nav__mobile-toggle"
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="mk-nav__mobile-icon" aria-hidden="true" /> : <Menu className="mk-nav__mobile-icon" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div id="mobile-menu" className={clsx("mk-mobile-menu", mobileOpen && "is-open")} role="dialog" aria-label="Navigation menu" aria-modal="true">
          <nav className="mk-mobile-menu__inner">
            <ul className="mk-mobile-menu__list">
              {NAV_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={clsx("mk-mobile-menu__link", linkIsActive(pathname, item.href) && "is-active")}
                    onClick={() => setMobileOpen(false)}
                    aria-current={linkIsActive(pathname, item.href) ? "page" : undefined}
                  >
                    <item.icon className="mk-mobile-menu__icon" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mk-mobile-menu__actions">
              <Link href="/login" className="mk-btn mk-btn--ghost mk-btn--full" onClick={() => setMobileOpen(false)}>
                Sign in
              </Link>
              <Link href="/signup" className="mk-btn mk-btn--primary mk-btn--full" onClick={() => setMobileOpen(false)}>
                Create account
              </Link>
            </div>
          </nav>
        </div>
      </header>
    </>
  );
}
