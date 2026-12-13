// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { selectWholeValue } from "@/lib/numberField";

/*
 * Klein, aber der Unterschied zwischen benutzbar und nicht: Auf einem Tablet
 * hat die Dezimaltastatur keine Pfeiltasten, mit denen sich der Schreibzeiger
 * setzen liesse. Ohne markierten Wert muesste man aus "20.00" Zeichen fuer
 * Zeichen eine "35" loeschen.
 */

function field(value: string) {
  let selected = 0;
  return {
    value,
    select: () => {
      selected += 1;
    },
    get selectedTimes() {
      return selected;
    },
  };
}

describe("a number field that is jumped into", () => {
  it("offers its whole value for overwriting", () => {
    const input = field("20.00");
    expect(selectWholeValue(input)).toBe(true);
    expect(input.selectedTimes).toBe(1);
  });

  it("leaves an empty field alone", () => {
    // Dort gibt es nichts zu markieren, und der Schreibzeiger steht ohnehin
    // schon an der einzigen Stelle, die es gibt.
    const input = field("");
    expect(selectWholeValue(input)).toBe(false);
    expect(input.selectedTimes).toBe(0);
  });

  it("does not stumble over a field that is not there", () => {
    expect(selectWholeValue(null)).toBe(false);
    expect(selectWholeValue(undefined)).toBe(false);
  });

  it("keeps the selection on mouseup after clicking an unfocused field, but allows drag-selecting and later clicks", () => {
    const input = document.createElement("input");
    input.type = "text";
    input.value = "42.5";
    document.body.appendChild(input);
    let selectCalls = 0;
    input.select = () => {
      selectCalls += 1;
    };
    try {
      // 1. Click into unfocused field: mousedown -> focus -> selectWholeValue -> mouseup within 4px
      input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: 50, clientY: 20 }));
      selectWholeValue(input);
      const clickUp = new MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX: 51, clientY: 20 });
      input.dispatchEvent(clickUp);
      expect(clickUp.defaultPrevented).toBe(true);
      expect(selectCalls).toBe(2);

      // 2. Subsequent click while already focused (no focus / selectWholeValue): mouseup is not prevented
      input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: 55, clientY: 20 }));
      const secondUp = new MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX: 55, clientY: 20 });
      input.dispatchEvent(secondUp);
      expect(secondUp.defaultPrevented).toBe(false);

      // 3. Drag-selection (> 4px travel) on first mousedown: mouseup is NOT prevented
      input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: 20, clientY: 20 }));
      selectWholeValue(input);
      const dragUp = new MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX: 60, clientY: 20 });
      input.dispatchEvent(dragUp);
      expect(dragUp.defaultPrevented).toBe(false);
    } finally {
      input.remove();
    }
  });
  it("ends the guard when the button is released outside the field, and keeps one guard per press", () => {
    const input = document.createElement("input");
    input.type = "text";
    input.value = "7";
    document.body.appendChild(input);
    let selectCalls = 0;
    input.select = () => {
      selectCalls += 1;
    };
    try {
      // Pressed in the field, released outside it: a later click in the focused field is left alone.
      input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
      selectWholeValue(input);
      document.body.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX: 10, clientY: 11 }));
      input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
      const later = new MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX: 10, clientY: 10 });
      input.dispatchEvent(later);
      expect(later.defaultPrevented).toBe(false);

      // A formula field selects twice in one press (focus, then after its draft re-renders): one guard, one extra select.
      selectCalls = 0;
      input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX: 30, clientY: 10 }));
      selectWholeValue(input);
      selectWholeValue(input);
      const up = new MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX: 30, clientY: 10 });
      input.dispatchEvent(up);
      expect(up.defaultPrevented).toBe(true);
      expect(selectCalls).toBe(3);
    } finally {
      input.remove();
    }
  });
});
