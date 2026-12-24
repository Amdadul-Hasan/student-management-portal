import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ExamQuestionEditor from "../../frontend/src/components/ExamQuestionEditor";
import type { Question } from "portal-shared";

const questions: Question[] = [
  {
    type: "single",
    question: "Question A",
    options: ["A1", "A2"],
    answer: 1,
    marks: 2,
  },
  {
    type: "multiple",
    question: "Question B",
    options: ["B1", "B2", "B3"],
    answers: [0, 2],
    marks: 3,
  },
  {
    type: "single",
    question: "Question C",
    options: ["C1", "C2"],
    answer: 0,
    marks: 1,
  },
];

function renderEditor(initialQuestions = questions, locked = false) {
  const onChange = vi.fn();

  render(
    <ExamQuestionEditor
      questions={initialQuestions}
      onChange={onChange}
      locked={locked}
    />,
  );

  return { onChange };
}

describe("ExamQuestionEditor question reordering", () => {
  it("moves a question up with its correct answers", async () => {
    const user = userEvent.setup();
    const { onChange } = renderEditor();

    await user.click(
      screen.getByRole("button", { name: "Move question 2 up" }),
    );

    const updated = onChange.mock.calls[0][0];

    expect(updated[0].question).toBe("Question B");
    expect(updated[0].type).toBe("multiple");
    expect(updated[0].options).toEqual(["B1", "B2", "B3"]);
    expect(updated[0].marks).toBe(3);

    if (updated[0].type === "multiple") {
      expect(updated[0].answers).toEqual([0, 2]);
    }

    expect(updated[1].question).toBe("Question A");
    expect(updated[1].options).toEqual(["A1", "A2"]);
    expect(updated[1].marks).toBe(2);

    if (updated[1].type === "single") {
      expect(updated[1].answer).toBe(1);
    }
  });

  it("moves a question down with its correct answer", async () => {
    const user = userEvent.setup();
    const { onChange } = renderEditor();

    await user.click(
      screen.getByRole("button", { name: "Move question 1 down" }),
    );

    const updated = onChange.mock.calls[0][0];

    expect(updated[0].question).toBe("Question B");
    expect(updated[1].question).toBe("Question A");
    expect(updated[1].options).toEqual(["A1", "A2"]);
    expect(updated[1].marks).toBe(2);

    if (updated[1].type === "single") {
      expect(updated[1].answer).toBe(1);
    }

    if (updated[0].type === "multiple") {
      expect(updated[0].answers).toEqual([0, 2]);
    }
  });

  it("disables Move Up for the first question", () => {
    renderEditor();

    expect(
      screen.getByRole("button", { name: "Move question 1 up" }),
    ).toBeDisabled();
  });

  it("disables Move Down for the last question", () => {
    renderEditor();

    expect(
      screen.getByRole("button", { name: "Move question 3 down" }),
    ).toBeDisabled();
  });

  it("disables all reorder buttons when exam is locked", () => {
    renderEditor(questions, true);

    expect(
      screen.getByRole("button", { name: "Move question 1 up" }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", { name: "Move question 1 down" }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", { name: "Move question 2 up" }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", { name: "Move question 2 down" }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", { name: "Move question 3 up" }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", { name: "Move question 3 down" }),
    ).toBeDisabled();
  });
});
