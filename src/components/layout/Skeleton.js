"use client";

import styles from "./Skeleton.module.css";

export function Skeleton({ className, variant = "text" }) {
  const cls = `${styles.skeleton} ${styles[variant]} ${className ?? ""}`;

  return (
    <span
      className={cls}
      data-testid={`skeleton-${variant}`}
      aria-hidden="true"
    />
  );
}

export function SkeletonText({ count = 3, className }) {
  return (
    <div className={styles.skeletonText}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton
          key={i}
          variant={i === count - 1 ? "short" : "text"}
          className={className}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className }) {
  const cls = `${styles.skeletonCard} ${className ?? ""}`;

  return (
    <div className={cls}>
      <Skeleton variant="header" />
      <SkeletonText count={3} />
    </div>
  );
}

export function SkeletonTicket({ className }) {
  const cls = `${styles.skeletonTicket} ${className ?? ""}`;

  return (
    <article className={cls}>
      <Skeleton variant="header" />
      <div className={styles.skeletonContent}>
        <Skeleton variant="text" className={styles.skeletonTitle} />
        <Skeleton variant="short" className={styles.skeletonMeta} />
        <Skeleton variant="short" className={styles.skeletonMeta} />
      </div>
      <div className={styles.skeletonBadges}>
        <Skeleton variant="badge" />
        <Skeleton variant="badge" />
      </div>
    </article>
  );
}

export function SkeletonUserRow({ className }) {
  const cls = `${styles.skeletonUserRow} ${className ?? ""}`;

  return (
    <tr className={cls}>
      <td className={styles.skeletonUserCell}>
        <Skeleton variant="avatar" />
        <div className={styles.skeletonUserInfo}>
          <Skeleton variant="text" className={styles.skeletonUserName} />
          <Skeleton variant="short" className={styles.skeletonUserEmail} />
        </div>
      </td>
      <td>
        <Skeleton variant="badge" />
      </td>
      <td>
        <Skeleton variant="badge" />
      </td>
      <td>
        <Skeleton variant="short" />
      </td>
      <td>
        <Skeleton variant="badge" />
      </td>
    </tr>
  );
}

export function SkeletonDashboardStat({ className }) {
  const cls = `${styles.skeletonStatCard} ${className ?? ""}`;

  return (
    <div className={cls}>
      <Skeleton variant="text" className={styles.skeletonStatLabel} />
      <Skeleton variant="text" className={styles.skeletonStatValue} />
    </div>
  );
}
