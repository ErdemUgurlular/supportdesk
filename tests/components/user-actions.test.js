import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { it, expect, vi } from "vitest";
import UserActions from "@/components/admin/users/UserActions";

const { updateAccountStatus, updateUserRole, deleteUser } = vi.hoisted(() => ({
  updateAccountStatus: vi.fn(),
  updateUserRole: vi.fn(),
  deleteUser: vi.fn(),
}));
vi.mock("@/lib/actions/admin-actions", () => ({
  updateAccountStatus,
  updateUserRole,
  deleteUser,
}));
const pending = {
  id: "2",
  full_name: "Test User",
  role: "user",
  account_status: "pending",
};

it("cancels approval without calling the server action", async () => {
  const user = userEvent.setup();
  render(<UserActions user={pending} currentUserId="1" />);
  await user.click(screen.getByRole("button", { name: "Approve" }));
  const dialog = screen.getByRole("alertdialog");
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(updateAccountStatus).not.toHaveBeenCalled();
});
it("confirms approval and refreshes the user list", async () => {
  updateAccountStatus.mockResolvedValue({ message: "Approved" });
  const onChanged = vi.fn();
  const user = userEvent.setup();
  render(
    <UserActions user={pending} currentUserId="1" onChanged={onChanged} />,
  );
  await user.click(screen.getByRole("button", { name: "Approve" }));
  await user.click(
    within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Approve Account",
    }),
  );
  expect(await screen.findByRole("status")).toHaveTextContent("Approved");
  expect(updateAccountStatus).toHaveBeenCalledWith("2", "approved");
  expect(onChanged).toHaveBeenCalledTimes(1);
});
it("hides the delete button for the current account", () => {
  render(
    <UserActions
      user={{ ...pending, account_status: "approved", role: "admin" }}
      currentUserId="2"
    />,
  );
  expect(
    screen.queryByRole("button", { name: "Delete" }),
  ).not.toBeInTheDocument();
});
it("displays server errors when deletion fails", async () => {
  deleteUser.mockRejectedValue(new Error("Deletion denied"));
  const user = userEvent.setup();
  render(<UserActions user={pending} currentUserId="1" />);
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await user.click(
    within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Delete Account",
    }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("Deletion denied");
  expect(deleteUser).toHaveBeenCalledWith("2");
});
