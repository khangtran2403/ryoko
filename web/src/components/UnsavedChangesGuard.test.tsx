import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { createMemoryRouter, Link, RouterProvider, useNavigate } from "react-router-dom";
import { expect, it } from "vitest";
import { useUnsavedChanges } from "./UnsavedChangesGuard";

function Editor() {
  const [value, setValue] = useState("");
  const navigate = useNavigate();
  const unsavedChanges = useUnsavedChanges(value !== "");

  return (
    <main>
      <label>Hotel name<input value={value} onChange={(event) => setValue(event.target.value)} /></label>
      <Link to="/destination">Go to destination</Link>
      <button type="button" onClick={() => { unsavedChanges.allowNavigation(); navigate("/destination"); }}>
        Save and leave
      </button>
      {unsavedChanges.guard}
    </main>
  );
}

function renderGuard() {
  const router = createMemoryRouter([
    { path: "/edit", element: <Editor /> },
    { path: "/destination", element: <h1>Destination</h1> },
  ], { initialEntries: ["/edit"] });
  render(<RouterProvider router={router} />);
}

it("keeps the user on a dirty form when they cancel navigation", async () => {
  const user = userEvent.setup();
  renderGuard();

  await user.type(screen.getByLabelText("Hotel name"), "Ryoko House");
  await user.click(screen.getByRole("link", { name: "Go to destination" }));

  const dialog = screen.getByRole("dialog", { name: "Leave without saving?" });
  expect(dialog).toBeVisible();
  expect(screen.getByRole("button", { name: "Keep editing" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(screen.getByLabelText("Hotel name")).toHaveValue("Ryoko House");
  expect(screen.queryByRole("heading", { name: "Destination" })).not.toBeInTheDocument();
});

it("continues blocked navigation after the user discards changes", async () => {
  const user = userEvent.setup();
  renderGuard();

  await user.type(screen.getByLabelText("Hotel name"), "Ryoko House");
  await user.click(screen.getByRole("link", { name: "Go to destination" }));
  await user.click(screen.getByRole("button", { name: "Discard changes" }));

  expect(await screen.findByRole("heading", { name: "Destination" })).toBeVisible();
});

it("allows successful saves to navigate without prompting", async () => {
  const user = userEvent.setup();
  renderGuard();

  await user.type(screen.getByLabelText("Hotel name"), "Ryoko House");
  await user.click(screen.getByRole("button", { name: "Save and leave" }));

  expect(await screen.findByRole("heading", { name: "Destination" })).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("requests a browser warning only while changes are unsaved", async () => {
  const user = userEvent.setup();
  renderGuard();

  const cleanEvent = new Event("beforeunload", { cancelable: true });
  fireEvent(window, cleanEvent);
  expect(cleanEvent.defaultPrevented).toBe(false);

  await user.type(screen.getByLabelText("Hotel name"), "Ryoko House");
  const dirtyEvent = new Event("beforeunload", { cancelable: true });
  fireEvent(window, dirtyEvent);
  expect(dirtyEvent.defaultPrevented).toBe(true);
});
