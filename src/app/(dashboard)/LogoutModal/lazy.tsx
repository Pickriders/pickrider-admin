"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const LogoutModal = dynamic(() => import("./index").then((mod) => mod.LogoutModal), { ssr: false });

/**
 * The sign-out dialog, loaded the first time `?logout=true` appears. It brings framer-motion and
 * the dialog primitives, which no page needs until someone asks to sign out. Once loaded it stays
 * mounted so the dialog can animate closed.
 */
export function LazyLogoutModal() {
  const wanted = useSearchParams().get("logout") === "true";
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (wanted) setLoaded(true);
  }, [wanted]);
  return wanted || loaded ? <LogoutModal /> : null;
}
