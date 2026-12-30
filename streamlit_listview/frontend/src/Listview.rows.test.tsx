import { memo } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Listview } from "./Listview";
import type { ListItemProps } from "./components/ListItem";
import { makeData } from "./test/makeData";

const { rendered } = vi.hoisted(() => ({ rendered: vi.fn() }));

// The real row behind a memo that notes each render: it renders exactly when
// one of the row's props changed, as the row itself does. Its own file, so the
// mock cannot leak into the main Listview suite.
vi.mock("./components/ListItem", async (importOriginal) => {
  const { ListItem } =
    await importOriginal<typeof import("./components/ListItem")>();
  return {
    ListItem: memo(function CountedListItem(props: ListItemProps) {
      rendered(props.item.id);
      return <ListItem {...props} />;
    }),
  };
});

describe("row renders", () => {
  it("a click on one row renders no added row again", () => {
    render(
      <Listview
        data={makeData({
          accept_new_options: true,
          selection_mode: "multi",
          default_ids: ["Kiwi", "Mango"],
        })}
        setStateValue={vi.fn()}
      />,
    );
    const row = (id: string) => screen.getByTestId(`stListviewOption-${id}`);
    fireEvent.click(row("a")); // takes the focus
    rendered.mockClear();
    fireEvent.click(row("a"));
    expect(rendered.mock.calls).toEqual([["a"]]);
    rendered.mockClear();
    fireEvent.click(row("Kiwi")); // takes the focus from Apple
    expect(rendered.mock.calls).toEqual([["a"], ["Kiwi"]]);
  });
});
