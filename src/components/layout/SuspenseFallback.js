"use client";

import {
  Skeleton,
  SkeletonCard,
  SkeletonTicket,
  SkeletonUserRow,
} from "./Skeleton";

import styles from "./SuspenseFallback.module.css";

function SkeletonDashboardStats() {
  return (
    <div className={styles.skeletonStats}>
      {[...Array(4)].map((_, i) => (
        <div key={i} className={styles.skeletonStatItem}>
          <Skeleton variant="short" />
          <Skeleton variant="text" />
        </div>
      ))}
    </div>
  );
}

export function SuspenseFallback({ variant = "default" }) {
  switch (variant) {
    case "default":
      return (
        <div className={styles.fallback}>
          <SkeletonCard />
          <Skeleton variant="text" className={styles.skeletonShort} />
        </div>
      );

    case "dashboard":
      return (
        <div className={styles.fallback}>
          <SkeletonDashboardStats />
          <SkeletonTicket />
        </div>
      );

    case "tickets":
      return (
        <div className={styles.fallback}>
          {[...Array(6)].map((_, i) => (
            <SkeletonTicket key={i} />
          ))}
        </div>
      );

    case "users":
      return (
        <div className={styles.fallback}>
          <table>
            <tbody>
              {[...Array(5)].map((_, i) => (
                <SkeletonUserRow key={i} />
              ))}
            </tbody>
          </table>
        </div>
      );

    case "details":
      return (
        <div className={styles.fallback}>
          <SkeletonCard />
          <div className={styles.skeletonChat}>
            {[...Array(3)].map((_, i) => (
              <SkeletonTicket key={i} />
            ))}
          </div>
        </div>
      );

    case "admin":
      return (
        <div className={styles.fallback}>
          <SkeletonCard />
        </div>
      );

    case "nav":
      return (
        <div className={styles.fallbackNav}>
          <Skeleton variant="text" className={styles.skeletonNavItem} />
          <Skeleton variant="text" className={styles.skeletonNavItem} />
          <Skeleton variant="text" className={styles.skeletonNavItem} />
        </div>
      );

    case "guest":
      return (
        <div className={styles.fallback}>
          <Skeleton variant="header" />
          <Skeleton variant="text" className={styles.skeletonShort} />
        </div>
      );

    default:
      return (
        <div className={styles.fallback}>
          <SkeletonCard />
        </div>
      );
  }
}
