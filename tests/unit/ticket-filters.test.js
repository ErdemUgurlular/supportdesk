import { describe, expect, it } from "vitest";

import { getFilteredTickets } from "../../src/lib/tickets/ticket-filters.js";

const tickets = [
  {
    id: 101,
    title: "Printer is not working",
    description: "The office printer does not print documents.",
    status: "open",
    priority: "high",
    createdAt: "2026-11-26T09:00:00.000Z",
    createdBy: { name: "Erdem Uğurlular" },
    assignedTo: { name: "Ayşe Yılmaz" },
  },
  {
    id: 102,
    title: "Cannot access email",
    description: "Outlook displays an authentication error.",
    status: "in_progress",
    priority: "urgent",
    createdAt: "2026-11-28T10:00:00.000Z",
    creator_name: "Mert Kaya",
    assignee_name: "Ayşe Yılmaz",
  },
  {
    id: 103,
    title: "Keyboard replacement",
    description: "Several keys are not responding.",
    status: "resolved",
    priority: "low",
    createdAt: "2026-11-27T12:00:00.000Z",
    createdBy: { name: "Deniz Demir" },
  },
  {
    id: 104,
    title: "VPN connection problem",
    description: "The remote connection disconnects frequently.",
    status: "open",
    priority: "medium",
    createdAt: "2026-11-25T08:00:00.000Z",
    assignedTo: { name: "Mert Kaya" },
  },
];

describe("getFilteredTickets", () => {
  it("uses default filters and sorts tickets by newest first", async () => {
    const result = await getFilteredTickets(tickets, {}, 10);

    expect(result.tickets.map((ticket) => ticket.id)).toEqual([
      102, 103, 101, 104,
    ]);
    expect(result.totalTickets).toBe(4);
    expect(result.currentPage).toBe(1);
    expect(result.totalPages).toBe(1);
    expect(result.filters).toEqual({
      search: "",
      status: "all",
      priority: "all",
      sort: "newest",
    });
  });

  it("searches case-insensitively in ticket titles and descriptions", async () => {
    const titleResult = await getFilteredTickets(tickets, { search: "PRINTER" });
    const descriptionResult = await getFilteredTickets(tickets, {
      search: "authentication error",
    });

    expect(titleResult.tickets.map((ticket) => ticket.id)).toEqual([101]);
    expect(descriptionResult.tickets.map((ticket) => ticket.id)).toEqual([102]);
  });

  it("searches ticket IDs and creator or assignee names", async () => {
    const idResult = await getFilteredTickets(tickets, { search: "103" });
    const creatorResult = await getFilteredTickets(tickets, {
      search: "erdem uğurlular",
    });
    const assigneeResult = await getFilteredTickets(tickets, {
      search: "ayşe yılmaz",
    });

    expect(idResult.tickets.map((ticket) => ticket.id)).toEqual([103]);
    expect(creatorResult.tickets.map((ticket) => ticket.id)).toEqual([101]);
    expect(assigneeResult.tickets.map((ticket) => ticket.id)).toEqual([102, 101]);
  });

  it("normalizes and combines status, priority, and search filters", async () => {
    const result = await getFilteredTickets(tickets, {
      search: ["  EMAIL  ", "ignored"],
      status: [" In Progress ", "open"],
      priority: ["URGENT"],
    });

    expect(result.tickets.map((ticket) => ticket.id)).toEqual([102]);
    expect(result.filters).toEqual({
      search: "EMAIL",
      status: "in_progress",
      priority: "urgent",
      sort: "newest",
    });
  });

  it("falls back to default filters when status, priority, or sort is invalid", async () => {
    const result = await getFilteredTickets(tickets, {
      status: "waiting",
      priority: "critical",
      sort: "random",
    });

    expect(result.filters).toEqual({
      search: "",
      status: "all",
      priority: "all",
      sort: "newest",
    });
    expect(result.tickets.map((ticket) => ticket.id)).toEqual([
      102, 103, 101, 104,
    ]);
  });

  it("sorts by priority and uses newest date to break priority ties", async () => {
    const highestFirst = await getFilteredTickets(tickets, {
      sort: "priorityHigh",
    });
    const lowestFirst = await getFilteredTickets(tickets, {
      sort: "priorityLow",
    });

    expect(highestFirst.tickets.map((ticket) => ticket.id)).toEqual([
      102, 101, 104, 103,
    ]);
    expect(lowestFirst.tickets.map((ticket) => ticket.id)).toEqual([
      103, 104, 101, 102,
    ]);
  });

  it("paginates results and clamps a page beyond the last page", async () => {
    const firstPage = await getFilteredTickets(tickets, { page: "1" }, 2);
    const secondPage = await getFilteredTickets(tickets, { page: "2" }, 2);
    const beyondLastPage = await getFilteredTickets(
      tickets,
      { page: "99" },
      2,
    );

    expect(firstPage.tickets.map((ticket) => ticket.id)).toEqual([102, 103]);
    expect(secondPage.tickets.map((ticket) => ticket.id)).toEqual([101, 104]);
    expect(secondPage.currentPage).toBe(2);
    expect(secondPage.totalPages).toBe(2);
    expect(beyondLastPage.tickets.map((ticket) => ticket.id)).toEqual([
      101, 104,
    ]);
    expect(beyondLastPage.currentPage).toBe(2);
  });

  it("uses page one for invalid page values and reports one page for no results", async () => {
    const invalidPage = await getFilteredTickets(tickets, { page: "0" }, 2);
    const noResults = await getFilteredTickets(tickets, {
      search: "no matching ticket",
    });

    expect(invalidPage.currentPage).toBe(1);
    expect(invalidPage.tickets.map((ticket) => ticket.id)).toEqual([102, 103]);
    expect(noResults.tickets).toEqual([]);
    expect(noResults.totalTickets).toBe(0);
    expect(noResults.totalPages).toBe(1);
    expect(noResults.currentPage).toBe(1);
  });

  it("supports promise-based search parameters", async () => {
    const result = await getFilteredTickets(
      tickets,
      Promise.resolve({ search: "VPN" }),
    );

    expect(result.tickets.map((ticket) => ticket.id)).toEqual([104]);
  });

  it("does not mutate the original tickets array while sorting", async () => {
    const originalOrder = tickets.map((ticket) => ticket.id);

    await getFilteredTickets(tickets, { sort: "oldest" });

    expect(tickets.map((ticket) => ticket.id)).toEqual(originalOrder);
  });
});
