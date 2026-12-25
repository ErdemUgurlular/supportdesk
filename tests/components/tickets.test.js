import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { it, expect, vi } from "vitest";
import TicketStatusSelector from "@/components/ticket-details/TicketStatusSelector";
import TicketChat from "@/components/ticket-details/TicketChat";
import TicketList from "@/components/tickets/TicketList";

const { router } = vi.hoisted(() => ({
  router: { refresh: vi.fn(), push: vi.fn(), replace: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/tickets",
  useSearchParams: () => new URLSearchParams("page=3&priority=high"),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }) => <a href={href}>{children}</a>,
}));

it("updates ticket status and refreshes on success", async () => {
  const action = vi
    .fn()
    .mockResolvedValue({ type: "success", message: "Updated" });
  render(<TicketStatusSelector currentStatus="open" action={action} />);
  await userEvent
    .setup()
    .selectOptions(screen.getByLabelText("Change Ticket Status"), "resolved");
  expect(await screen.findByRole("status")).toHaveTextContent("Updated");
  expect(action).toHaveBeenCalledWith("resolved");
  expect(router.refresh).toHaveBeenCalledTimes(1);
});
it("restores previous status on failure", async () => {
  const action = vi
    .fn()
    .mockResolvedValue({ type: "error", message: "Denied" });
  render(<TicketStatusSelector currentStatus="open" action={action} />);
  const select = screen.getByLabelText("Change Ticket Status");
  await userEvent.setup().selectOptions(select, "closed");
  expect(await screen.findByRole("status")).toHaveTextContent("Denied");
  expect(select).toHaveValue("open");
  expect(router.refresh).not.toHaveBeenCalled();
});
it("sends a chat message, clears draft and refreshes", async () => {
  const action = vi
    .fn()
    .mockResolvedValue({ type: "success", message: "Sent" });
  const user = userEvent.setup();
  render(<TicketChat comments={[]} currentUserId="1" action={action} />);
  expect(screen.getByText("No messages yet")).toBeInTheDocument();
  const draft = screen.getByRole("textbox");
  await user.type(draft, "Please check the printer");
  await user.click(screen.getByRole("button", { name: "Send Message" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Sent");
  expect(action.mock.calls[0][1].get("message")).toBe(
    "Please check the printer",
  );
  await waitFor(() => expect(draft).toHaveValue(""));
  expect(router.refresh).toHaveBeenCalled();
});
it("keeps existing priority and resets page when status changes", async () => {
  render(<TicketList heading="My Tickets" />);
  const status = screen
    .getByRole("option", { name: "All statuses" })
    .closest("select");
  await userEvent.setup().selectOptions(status, "open");
  expect(router.push).toHaveBeenCalledWith(
    "/tickets?priority=high&status=open",
  );
});
it("debounces search and resets pagination", async () => {
  render(<TicketList heading="My Tickets" />);
  await userEvent.setup().type(screen.getByRole("searchbox"), "printer");
  await waitFor(
    () =>
      expect(router.replace).toHaveBeenCalledWith(
        "/tickets?priority=high&search=printer",
      ),
    { timeout: 2000 },
  );
});
