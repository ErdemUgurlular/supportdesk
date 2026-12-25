"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import styles from "./NavLink.module.css";

export default function NavLink({ href, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isDisabled, setIsDisabled] = useState(false);

  const isActive =
    pathname === href ||
    (href !== "/" && pathname.startsWith(`/${href}`));

  // Disable nav links when navigation starts, enable when complete
  useEffect(() => {
    const events = router?.events;

    // router.events may not be available in all Next.js versions/configs
    if (!events) {
      return;
    }

    const handleRouteChangeStart = () => {
      setIsDisabled(true);
    };

    const handleRouteChangeComplete = () => {
      setIsDisabled(false);
    };

    const handleRouteChangeError = () => {
      setIsDisabled(false);
    };

    events.on("routeChangeStart", handleRouteChangeStart);
    events.on("routeChangeComplete", handleRouteChangeComplete);
    events.on("routeChangeError", handleRouteChangeError);

    return () => {
      events.off("routeChangeStart", handleRouteChangeStart);
      events.off(
        "routeChangeComplete",
        handleRouteChangeComplete,
      );
      events.off("routeChangeError", handleRouteChangeError);
    };
  }, [router?.events]);

  return (
    <Link
      href={href}
      className={`${styles.link} ${isActive ? styles.active : ""} ${
        isDisabled ? styles.disabled : ""
      }`}
      aria-current={isActive ? "page" : undefined}
      aria-disabled={isDisabled}
    >
      {children}
    </Link>
  );
}
