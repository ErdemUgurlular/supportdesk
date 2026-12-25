import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import LoginPage from "@/app/(public)/login/page";
import SignUpPage from "@/app/(public)/sign-up/page";
import Form from "@/components/form/Form";
import { ticketFormElements } from "@/lib/form-elements/new-ticket-form-elements";

vi.mock("@/components/auth/GuestOnly", () => ({
  default: ({ children }) => children,
}));
vi.mock("next/link", () => ({
  default: ({ href, children }) => <a href={href}>{children}</a>,
}));
const { signIn, signUp } = vi.hoisted(() => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
}));
vi.mock("@/lib/actions/auth-actions", () => ({ signIn, signUp }));

describe("SupportDesk forms", () => {
  it("renders login fields and signup link", () => {
    render(<LoginPage />);
    expect(screen.getByLabelText("Email Address")).toBeRequired();
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password",
    );
    expect(
      screen.getByRole("link", { name: "Create an account" }),
    ).toHaveAttribute("href", "/sign-up");
  });
  it("submits login credentials and displays an error", async () => {
    signIn.mockResolvedValue({ type: "error", message: "Invalid credentials" });
    const user = userEvent.setup();
    render(<LoginPage />);
    await user.type(screen.getByLabelText("Email Address"), "user@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign In" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid credentials",
    );
    const data = signIn.mock.calls[0][1];
    expect(data.get("email")).toBe("user@example.com");
    expect(data.get("password")).toBe("wrong-password");
  });
  it("submits signup and displays success", async () => {
    signUp.mockResolvedValue({ type: "success", message: "Account created" });
    const user = userEvent.setup();
    render(<SignUpPage />);
    await user.type(screen.getByLabelText("Full Name"), "Test User");
    await user.type(screen.getByLabelText("Email Address"), "new@example.com");
    await user.type(screen.getByLabelText("Password"), "test-password");
    await user.click(screen.getByRole("button", { name: "Create Account" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Account created",
    );
    expect(signUp.mock.calls[0][1].get("name")).toBe("Test User");
  });
  it("requires ticket fields and submits selected priority", async () => {
    const action = vi
      .fn()
      .mockResolvedValue({ type: "success", message: "Ticket created" });
    const user = userEvent.setup();
    render(
      <Form
        headerTitle="New ticket"
        formElements={ticketFormElements}
        action={action}
        submitMessage="Create Ticket"
      />,
    );
    const title = screen.getByLabelText("Ticket Title");
    const description = screen.getByLabelText("Description");
    const priority = screen.getByLabelText("Priority");
    expect(title).toBeRequired();
    expect(description).toBeRequired();
    expect(priority).toBeRequired();
    expect(title).toHaveAttribute("maxlength", "150");
    await user.type(title, "Printer issue");
    await user.type(description, "Printer is offline");
    await user.selectOptions(priority, "high");
    await user.click(screen.getByRole("button", { name: "Create Ticket" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Ticket created",
    );
    expect(Object.fromEntries(action.mock.calls[0][1])).toMatchObject({
      title: "Printer issue",
      description: "Printer is offline",
      priority: "high",
    });
  });
});
