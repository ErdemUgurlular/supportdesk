"use client";

import { useEffect, useState, useTransition } from "react";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import TicketCard from "./TicketCard";
import TicketPagination from "./TicketPagination";
import { SkeletonTicket } from "@/components/layout/Skeleton";

import styles from "./TicketList.module.css";

const VALID_STATUSES = ["all", "open", "in_progress", "resolved", "closed"];

const VALID_PRIORITIES = ["all", "low", "medium", "high", "urgent"];

const VALID_SORTS = ["newest", "oldest", "priorityHigh", "priorityLow"];

export default function TicketList({
  heading,
  description,
  tickets = [],
  totalTickets = 0,
  currentPage = 1,
  totalPages = 1,
  loading = false,
}) {
  // =========================================
  // 1. URL STATE
  // =========================================

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const queryString = searchParams.toString();

  const urlSearch = searchParams.get("search") ?? "";

  const rawStatus = searchParams.get("status") ?? "all";
  const rawPriority = searchParams.get("priority") ?? "all";
  const rawSort = searchParams.get("sort") ?? "newest";

  // Validate values for the UI.
  const status = VALID_STATUSES.includes(rawStatus.toLowerCase())
    ? rawStatus.toLowerCase()
    : "all";

  const priority = VALID_PRIORITIES.includes(rawPriority.toLowerCase())
    ? rawPriority.toLowerCase()
    : "all";

  const sort = VALID_SORTS.includes(rawSort) ? rawSort : "newest";

  const [search, setSearch] = useState(urlSearch);

  const [previousUrlSearch, setPreviousUrlSearch] = useState(urlSearch);

  const [isPending, startTransition] = useTransition();

  // =========================================
  // 2. SYNCHRONIZE SEARCH
  // =========================================

  // Synchronize the input when the URL changes,
  // including browser back and forward navigation.
  if (previousUrlSearch !== urlSearch) {
    setPreviousUrlSearch(urlSearch);
    setSearch(urlSearch);
  }

  // =========================================
  // 3. UPDATE URL FILTERS
  // =========================================

  function updateFilters(key, value) {
    const params = new URLSearchParams(queryString);

    if (value === "all" || value === "newest" || !value) {
      params.delete(key);
    } else {
      params.set(key, value);
    }

    // Reset pagination after changing filters.
    params.delete("page");

    const query = params.toString();

    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname);
    });
  }

  // =========================================
  // 4. DEBOUNCED SEARCH
  // =========================================

  useEffect(() => {
    const normalizedSearch = search.trim();

    if (normalizedSearch === urlSearch) {
      return;
    }

    const timeout = setTimeout(() => {
      const params = new URLSearchParams(queryString);

      if (normalizedSearch) {
        params.set("search", normalizedSearch);
      } else {
        params.delete("search");
      }

      // Reset pagination when searching.
      params.delete("page");

      const query = params.toString();

      startTransition(() => {
        router.replace(query ? `${pathname}?${query}` : pathname);
      });
    }, 400);

    return () => clearTimeout(timeout);
  }, [search, urlSearch, queryString, pathname, router]);

  // =========================================
  // 5. ACTIVE FILTERS
  // =========================================

  const activeFilters =
    Boolean(search.trim()) || status !== "all" || priority !== "all";

  // Prepare URL parameters for pagination.
  const currentSearchParams = Object.fromEntries(searchParams.entries());

  // =========================================
  // 6. RENDER
  // =========================================

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>{heading}</h1>
          <p>{description}</p>
        </div>

        <span className={styles.ticketCount}>{totalTickets} tickets</span>
      </header>

      {/* FILTERS */}

      <div className={styles.filters}>
        <input
          type="search"
          placeholder="Search tickets..."
          value={search}
          maxLength={100}
          onChange={(event) => setSearch(event.target.value)}
          className={styles.search}
        />

        <select
          value={status}
          onChange={(event) => updateFilters("status", event.target.value)}
          className={styles.select}
        >
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>

        <select
          value={priority}
          onChange={(event) => updateFilters("priority", event.target.value)}
          className={styles.select}
        >
          <option value="all">All priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>

        <select
          value={sort}
          onChange={(event) => updateFilters("sort", event.target.value)}
          className={styles.select}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="priorityHigh">Highest priority</option>
          <option value="priorityLow">Lowest priority</option>
        </select>
      </div>

      {/* RESULTS */}

      <div className={styles.resultsInfo}>
        <span>
          {loading
            ? "Loading tickets..."
            : `Showing ${tickets.length} of ${totalTickets} tickets`}
        </span>

        {isPending && <span>Updating...</span>}
      </div>

      {loading ? (
        <div className={styles.skeletonGrid}>
          {[...Array(6)].map((_, i) => (
            <SkeletonTicket key={i} />
          ))}
        </div>
      ) : tickets.length > 0 ? (
        <>
          <div className={styles.ticketGrid}>
            {tickets.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>

          <TicketPagination
            currentPage={currentPage}
            totalPages={totalPages}
            searchParams={currentSearchParams}
          />
        </>
      ) : (
        <div className={styles.emptyState}>
          <h3>No tickets found</h3>

          <p>
            {activeFilters
              ? "Try changing your search or filters."
              : "There are currently no tickets to display."}
          </p>
        </div>
      )}
    </section>
  );
}
