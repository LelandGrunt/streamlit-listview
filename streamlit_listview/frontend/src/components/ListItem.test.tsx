import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ListItem } from "./ListItem";
import type { ListItemProps, RowRemoval } from "./ListItem";
import type { ListviewItem } from "../types";
import type { RowIcon } from "../utils/icons";

const base: ListviewItem = { id: "a", label: "Apple" };

describe("ListItem", () => {
  it("renders the label, the option role, and the locked testid", () => {
    render(
      <ListItem
        item={base}
        domId="listview-opt-a"
        posInSet={1}
        setSize={1}
        selected={false}
        disabled={false}
        focused={false}
        muted={false}
        onSelect={vi.fn()}
      />,
    );
    const opt = screen.getByRole("option");
    expect(opt).toHaveTextContent("Apple");
    expect(opt.getAttribute("id")).toBe("listview-opt-a");
    expect(opt.getAttribute("data-testid")).toBe("stListviewOption-a");
    expect(opt.getAttribute("aria-selected")).toBe("false");
  });

  it("renders the label as plain text, not Markdown", () => {
    // Only the widget's label and help render Markdown (README, "Markdown").
    render(
      <ListItem
        item={{ id: "a", label: "**Apple**" }}
        domId="listview-opt-a"
        posInSet={1}
        setSize={1}
        selected={false}
        disabled={false}
        focused={false}
        muted={false}
        onSelect={vi.fn()}
      />,
    );
    const opt = screen.getByRole("option");
    expect(opt).toHaveTextContent("**Apple**");
    expect(opt.querySelector("strong")).toBeNull();
  });

  it("reflects the selected state via aria-selected", () => {
    const { container } = render(
      <ListItem
        item={base}
        domId="listview-opt-a"
        posInSet={1}
        setSize={1}
        selected={true}
        disabled={false}
        focused={false}
        muted={false}
        onSelect={vi.fn()}
      />,
    );
    const opt = screen.getByRole("option");
    expect(opt.getAttribute("aria-selected")).toBe("true");
    // the attribute IS the styling hook — listview.css selects on it directly
    expect(container.querySelector('[aria-selected="true"]')).not.toBeNull();
  });

  it("calls onSelect with the id when clicked", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(
      <ListItem
        item={base}
        domId="listview-opt-a"
        posInSet={1}
        setSize={1}
        selected={false}
        disabled={false}
        focused={false}
        muted={false}
        onSelect={onSelect}
      />,
    );
    await user.click(screen.getByRole("option"));
    expect(onSelect).toHaveBeenCalledWith("a");
  });

  it("does not call onSelect for a disabled item and sets aria-disabled", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <ListItem
        item={{ id: "a", label: "Apple", disabled: true }}
        domId="listview-opt-a"
        posInSet={1}
        setSize={1}
        selected={false}
        disabled={true}
        focused={false}
        muted={false}
        onSelect={onSelect}
      />,
    );
    const opt = screen.getByRole("option");
    expect(opt.getAttribute("aria-disabled")).toBe("true");
    await user.click(opt);
    expect(onSelect).not.toHaveBeenCalled();
    // the attribute IS the styling hook — listview.css selects on it directly
    expect(container.querySelector('[aria-disabled="true"]')).not.toBeNull();
  });

  it("adds focused and muted classes", () => {
    const { container } = render(
      <ListItem
        item={base}
        domId="listview-opt-a"
        posInSet={1}
        setSize={1}
        selected={false}
        disabled={false}
        focused={true}
        muted={true}
        onSelect={vi.fn()}
      />,
    );
    expect(container.querySelector(".listview-item--focused")).not.toBeNull();
    expect(container.querySelector(".listview-item--muted")).not.toBeNull();
  });

  it("reports its place in the whole list through aria-posinset and aria-setsize", () => {
    render(
      <ListItem
        item={base}
        domId="listview-opt-a"
        posInSet={23456}
        setSize={100000}
        selected={false}
        disabled={false}
        focused={false}
        muted={false}
        onSelect={vi.fn()}
      />,
    );
    const opt = screen.getByRole("option");
    expect(opt.getAttribute("aria-posinset")).toBe("23456");
    expect(opt.getAttribute("aria-setsize")).toBe("100000");
    // a listbox has no levels
    expect(opt.getAttribute("aria-level")).toBeNull();
  });

  it("renders as a treeitem at its level when it is a row of a tree", () => {
    // collapsible_groups makes the list a tree: a row is a selectable treeitem
    // under its group's treeitem.
    render(
      <ListItem
        item={base}
        domId="listview-opt-a"
        posInSet={2}
        setSize={3}
        level={2}
        selected={true}
        disabled={false}
        focused={false}
        muted={false}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.queryByRole("option")).toBeNull();
    const row = screen.getByRole("treeitem");
    expect(row.getAttribute("aria-level")).toBe("2");
    expect(row.getAttribute("aria-selected")).toBe("true");
    expect(row.getAttribute("aria-posinset")).toBe("2");
    expect(row.getAttribute("aria-setsize")).toBe("3");
    expect(row.getAttribute("data-testid")).toBe("stListviewOption-a");
  });
});

describe("ListItem removal", () => {
  function setup(removal?: RowRemoval) {
    const onSelect = vi.fn();
    render(
      <ListItem
        item={{ id: "Mango", label: "Mango" }}
        domId="listview-opt-Mango"
        posInSet={1}
        setSize={1}
        selected={false}
        disabled={false}
        focused={false}
        muted={false}
        onSelect={onSelect}
        removal={removal}
      />,
    );
    return { onSelect };
  }

  it("draws a × that removes the row and does not select it", () => {
    const onRemove = vi.fn();
    const { onSelect } = setup({
      text: "Remove (Delete key)",
      textId: "remove-text",
      onRemove,
    });
    // The × adds nothing to the row's name; the description says what to do.
    const row = screen.getByRole("option", { name: "Mango" });
    expect(row).toHaveAttribute("aria-describedby", "remove-text");
    const remove = screen.getByTestId("stListviewRemoveOption-Mango");
    expect(remove).toHaveAttribute("title", "Remove (Delete key)");
    expect(remove).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(remove);
    expect(onRemove.mock.calls).toEqual([["Mango"]]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("draws no × without removal", () => {
    setup();
    expect(screen.queryByTestId("stListviewRemoveOption-Mango")).toBeNull();
    expect(screen.getByRole("option")).not.toHaveAttribute("aria-describedby");
  });
});

describe("the icon of a row", () => {
  const material: RowIcon = {
    kind: "material",
    content: "table",
    style: undefined,
  };
  const emoji: RowIcon = { kind: "text", content: "👓", style: undefined };
  const image: RowIcon = {
    kind: "image",
    content: "",
    style: { backgroundImage: 'url("https://example.com/a.svg")' },
  };

  function renderItem(props: Partial<ListItemProps> = {}) {
    const onSelect = vi.fn();
    render(
      <ListItem
        item={{ id: "a", label: "Orders" }}
        domId="listview-opt-a"
        posInSet={1}
        setSize={1}
        selected={false}
        disabled={false}
        focused={false}
        muted={false}
        onSelect={onSelect}
        {...props}
      />,
    );
    return { onSelect, icon: screen.queryByTestId("stListviewOptionIcon-a") };
  }

  it("stands in front of the label", () => {
    const { icon } = renderItem({ icon: material });
    expect(icon).toHaveClass(
      "listview-item__icon",
      "listview-item__icon--material",
    );
    expect(icon).toHaveTextContent("table");
    expect(icon!.nextElementSibling).toHaveClass("listview-item__label");
  });

  it("draws an image as a background", () => {
    const { icon } = renderItem({ icon: image });
    expect(icon).toHaveClass("listview-item__icon--image");
    expect(icon).toBeEmptyDOMElement();
    expect(icon!.style.backgroundImage).toBe(
      'url("https://example.com/a.svg")',
    );
  });

  it("shows its text as a tooltip and speaks it before the label", () => {
    const { icon } = renderItem({
      icon: material,
      item: { id: "a", label: "Orders", icon_text: "Table" },
    });
    expect(icon).toHaveAttribute("title", "Table");
    // No stylesheet runs here, so nothing sets the two words apart;
    // e2e/test_icons.py checks the exact name in each browser.
    expect(
      screen.getByRole("option", { name: /^Table ?Orders$/ }),
    ).toBeInTheDocument();
  });

  it.each([material, emoji])(
    "keeps a $kind icon without a text from screen readers",
    (withoutText) => {
      const { icon } = renderItem({ icon: withoutText });
      expect(icon).toHaveAttribute("aria-hidden", "true");
      expect(icon).not.toHaveAttribute("title");
      expect(
        screen.getByRole("option", { name: "Orders" }),
      ).toBeInTheDocument();
    },
  );

  it("selects its row once on a click", async () => {
    const { icon, onSelect } = renderItem({ icon: material });
    await userEvent.setup().click(icon!);
    expect(onSelect.mock.calls).toEqual([["a"]]);
  });

  it("is absent on a row without one", () => {
    expect(renderItem().icon).toBeNull();
  });
});
