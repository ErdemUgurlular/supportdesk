import Link from "next/link";

import styles from "./TicketPagination.module.css";

export default function TicketPagination({
  currentPage,
  totalPages,
  searchParams,
}) {
  if (totalPages <= 1) {
    return null;
  }

  function getPageUrl(page) {
    const params = new URLSearchParams();

    Object.entries(searchParams).forEach(([key, value]) => {
      if (value && key !== "page") {
        params.set(key, value);
      }
    });

    params.set("page", String(page));

    return `?${params.toString()}`;
  }

  return (
    <nav className={styles.pagination} aria-label="Ticket pagination">
      {currentPage > 1 ? (
        <Link href={getPageUrl(currentPage - 1)} className={styles.button}>
          Previous
        </Link>
      ) : (
        <span
          className={`${styles.button} ${styles.disabled}`}
          aria-disabled="true"
        >
          Previous
        </span>
      )}

      <span className={styles.pageInfo}>
        Page {currentPage} of {totalPages}
      </span>

      {currentPage < totalPages ? (
        <Link href={getPageUrl(currentPage + 1)} className={styles.button}>
          Next
        </Link>
      ) : (
        <span
          className={`${styles.button} ${styles.disabled}`}
          aria-disabled="true"
        >
          Next
        </span>
      )}
    </nav>
  );
}
