import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type FormEvent } from "react";
import { expect, it, vi } from "vitest";
import { useFieldValidation } from "./formValidation";

const rules = {
  name: {
    requiredMessage: "Enter a hotel name.",
    validate: (value: string) => value.trim() ? null : "Enter a hotel name.",
  },
};

function ValidationHarness({ onSubmit = vi.fn() }: { onSubmit?: () => void }) {
  const validation = useFieldValidation(rules);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (validation.validateForm(event.currentTarget)) onSubmit();
  }

  const error = validation.errors.name;
  return (
    <form onSubmit={submit} {...validation.formProps}>
      <label htmlFor="name">Hotel name</label>
      <input id="name" required {...validation.fieldProps("name", "name-error")} />
      {error && <span id="name-error" aria-live="polite">{error}</span>}
      <button type="submit">Save</button>
    </form>
  );
}

function DescribedHarness() {
  const validation = useFieldValidation({
    name: {
      requiredMessage: "Enter a name.",
      validate: (value: string) => value.trim() ? null : "Enter a name.",
    },
  });
  const error = validation.errors.name;
  return <form {...validation.formProps}>
    <span id="name-hint">Use a public name.</span>
    <input required {...validation.fieldProps("name", "name-error", "name-hint")} />
    {error && <span id="name-error">{error}</span>}
  </form>;
}

it("does not announce an untouched required field", async () => {
  const user = userEvent.setup();
  render(<ValidationHarness />);

  await user.click(screen.getByLabelText("Hotel name"));
  await user.tab();

  expect(screen.queryByText("Enter a hotel name.")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Hotel name")).not.toHaveAttribute("aria-invalid");
});

it("shows an associated error after an invalid edited field loses focus", async () => {
  const user = userEvent.setup();
  render(<ValidationHarness />);
  const name = screen.getByLabelText("Hotel name");

  await user.type(name, "   ");
  await user.tab();

  expect(name).toHaveAttribute("aria-invalid", "true");
  expect(name).toHaveAttribute("aria-describedby", "name-error");
  expect(screen.getByText("Enter a hotel name.")).toBeVisible();
});

it("clears an existing error immediately after correction", async () => {
  const user = userEvent.setup();
  render(<ValidationHarness />);
  const name = screen.getByLabelText("Hotel name");

  await user.type(name, "   ");
  await user.tab();
  await user.click(name);
  await user.type(name, "Ryoko House");

  expect(name).not.toHaveAttribute("aria-invalid");
  expect(screen.queryByText("Enter a hotel name.")).not.toBeInTheDocument();
});

it("focuses the first invalid field and blocks submission", async () => {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  render(<ValidationHarness onSubmit={onSubmit} />);

  await user.click(screen.getByRole("button", { name: "Save" }));

  expect(screen.getByLabelText("Hotel name")).toHaveFocus();
  expect(screen.getByLabelText("Hotel name")).toHaveAttribute("aria-invalid", "true");
  expect(onSubmit).not.toHaveBeenCalled();
});

it("preserves persistent help text when an error is added", async () => {
  const user = userEvent.setup();
  render(<DescribedHarness />);
  const input = screen.getByRole("textbox");

  expect(input).toHaveAttribute("aria-describedby", "name-hint");
  await user.type(input, " ");
  await user.tab();

  expect(input).toHaveAttribute("aria-describedby", "name-hint name-error");
});
