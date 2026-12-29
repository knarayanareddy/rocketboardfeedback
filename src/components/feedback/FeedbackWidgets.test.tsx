import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SelectCard, RankedCard, SliderField } from "./FeedbackWidgets";

describe("SelectCard", () => {
  it("renders an accessible toggle button and reports clicks", () => {
    const onClick = vi.fn();
    render(<SelectCard label="GitHub" selected={false} onClick={onClick} />);

    const button = screen.getByRole("button", { name: /GitHub/ });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("exposes the selected state through aria-pressed", () => {
    render(<SelectCard label="GitHub" selected onClick={() => {}} />);
    expect(screen.getByRole("button", { name: /GitHub/ })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("RankedCard", () => {
  it("calls move and remove handlers and disables unavailable moves", () => {
    const onRemove = vi.fn();
    const onMoveUp = vi.fn();
    const onMoveDown = vi.fn();

    render(
      <RankedCard
        rank={1}
        label="Stale docs"
        onRemove={onRemove}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
        canMoveUp={false}
        canMoveDown
      />,
    );

    const up = screen.getByRole("button", { name: "Move Stale docs up" });
    const down = screen.getByRole("button", { name: "Move Stale docs down" });
    const remove = screen.getByRole("button", { name: "Remove Stale docs" });

    expect(up).toBeDisabled();
    expect(down).toBeEnabled();

    fireEvent.click(down);
    fireEvent.click(remove);
    expect(onMoveUp).not.toHaveBeenCalled();
    expect(onMoveDown).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});

describe("SliderField", () => {
  it("associates the label with the range input and reports changes", () => {
    const onChange = vi.fn();
    render(<SliderField label="Frustration level" value={5} onChange={onChange} />);

    const slider = screen.getByLabelText("Frustration level");
    expect(slider).toHaveAttribute("type", "range");
    expect(slider).toHaveValue("5");

    fireEvent.change(slider, { target: { value: "8" } });
    expect(onChange).toHaveBeenCalledWith(8);
  });
});
