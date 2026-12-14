import Link from "next/link";

import { PickridersLogo } from "@/components/svg/PickridersLogo";

import { AlertBell } from "@/components/alerts/alert-bell";

import { MobileNav } from "../MobileNav";
import { LiveIndicator } from "./LiveIndicator";
import { ThemeToggle } from "./ThemeToggle";

export const Header = () => {
  return (
    <header className="sticky top-0 z-30 flex h-[4.5rem] items-center justify-between border-b border-line bg-card/90 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-x-3">
        <MobileNav />
        <Link href="/dashboard" aria-label="Pickriders dashboard" className="inline-flex items-center">
          <PickridersLogo className="h-8 w-auto sm:h-9" />
        </Link>
      </div>
      <div className="flex items-center gap-x-2 sm:gap-x-3">
        <LiveIndicator />
        <AlertBell />
        <ThemeToggle />
      </div>
    </header>
  );
};
