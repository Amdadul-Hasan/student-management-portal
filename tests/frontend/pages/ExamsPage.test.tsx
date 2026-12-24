import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ExamListItem } from "portal-shared";

vi.mock("../../../frontend/src/api");

import { api } from "../../../frontend/src/api";
import ExamsPage, { fmtDateTime } from "../../../frontend/src/pages/ExamsPage";

const mockedApi = vi.mocked(api);

function makeExamListItem(overrides: Partial<ExamListItem> = {}): ExamListItem {
  return {
    id: 1,
    title: "Sample Exam",
    starts_at: "2026-12-05T10:00:00.000Z",
    ends_at: "2026-12-05T11:00:00.000Z",
    share_token: "tok-abc123",
    created_at: "2026-12-01 09:00:00",
    submission_count: 3,
    ...overrides,
  };
}

function renderExamsPage() {
  const user = userEvent.setup();
  const view = render(
    <MemoryRouter initialEntries={["/exams"]}>
      <ExamsPage />
    </MemoryRouter>,
  );
  return { user, ...view };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedApi.getExams.mockResolvedValue([]);
  mockedApi.createExam.mockResolvedValue({
    id: 99,
    title: "Quiz 1",
    share_token: "tok-new",
  });
});

// Note: ExamsPage now uses ExamQuestionEditor (from EXAM-01) instead of a pasted-JSON textarea,
// so there is no client-side JSON parsing on this page. Validation is handled by the server.
describe("ExamsPage", () => {
  it("renders each exam with title, submission count, share link, View submissions link, and Export download link", async () => {
    mockedApi.getExams.mockResolvedValueOnce([
      makeExamListItem({
        id: 10,
        title: "Midterm Exam",
        submission_count: 12,
        share_token: "mid-123",
      }),
      makeExamListItem({
        id: 11,
        title: "Final Exam",
        submission_count: 0,
        share_token: "fin-456",
      }),
    ]);

    renderExamsPage();

    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(2);

    const first = within(items[0]);
    expect(first.getByText("Midterm Exam")).toBeInTheDocument();
    expect(first.getByText("12 submissions")).toBeInTheDocument();
    expect(first.getByText("/exam/mid-123")).toBeInTheDocument();
    expect(
      first.getByRole("link", { name: "View submissions" }),
    ).toHaveAttribute("href", "/exams/10/submissions");
    const firstExport = first.getByRole("link", { name: "Export" });
    expect(firstExport).toHaveAttribute("href", "/api/exams/10/export");
    expect(firstExport).toHaveAttribute("download");

    const second = within(items[1]);
    expect(second.getByText("Final Exam")).toBeInTheDocument();
    expect(second.getByText("0 submissions")).toBeInTheDocument();
    expect(second.getByText("/exam/fin-456")).toBeInTheDocument();
    expect(
      second.getByRole("link", { name: "View submissions" }),
    ).toHaveAttribute("href", "/exams/11/submissions");
    const secondExport = second.getByRole("link", { name: "Export" });
    expect(secondExport).toHaveAttribute("href", "/api/exams/11/export");
    expect(secondExport).toHaveAttribute("download");
  });

  it("shows the formatted date range only when both starts_at and ends_at are set", async () => {
    const startIso = "2026-12-05T10:00:00.000Z";
    const endIso = "2026-12-05T11:30:00.000Z";

    mockedApi.getExams.mockResolvedValueOnce([
      makeExamListItem({
        id: 1,
        title: "With Window",
        starts_at: startIso,
        ends_at: endIso,
      }),
      makeExamListItem({
        id: 2,
        title: "Missing Start",
        starts_at: null,
        ends_at: endIso,
      }),
      makeExamListItem({
        id: 3,
        title: "Missing End",
        starts_at: startIso,
        ends_at: null,
      }),
      makeExamListItem({
        id: 4,
        title: "No Window",
        starts_at: null,
        ends_at: null,
      }),
    ]);

    renderExamsPage();

    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(4);

    const expectedRange = `${fmtDateTime(startIso)} to ${fmtDateTime(endIso)}`;
    expect(within(items[0]).getByText(expectedRange)).toBeInTheDocument();
    expect(within(items[1]).queryByText(/ to /)).not.toBeInTheDocument();
    expect(within(items[2]).queryByText(/ to /)).not.toBeInTheDocument();
    expect(within(items[3]).queryByText(/ to /)).not.toBeInTheDocument();
  });

  it("submits a new exam with ISO dates and null story, then clears fields and reloads exams", async () => {
    mockedApi.getExams
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        makeExamListItem({ id: 99, title: "Quiz 1", share_token: "tok-new" }),
      ]);

    const { user } = renderExamsPage();
    await waitFor(() => expect(mockedApi.getExams).toHaveBeenCalledTimes(1));

    const titleInput = screen.getByLabelText("Exam title");
    const opensAtInput = screen.getByLabelText("Opens at");
    const closesAtInput = screen.getByLabelText("Closes at");
    const questionInput = screen.getByLabelText("Question 1 text");
    const option1Input = screen.getByLabelText("Question 1 option 1");
    const option2Input = screen.getByLabelText("Question 1 option 2");
    const storyInput = screen.getByLabelText("Story in markdown");

    await user.type(titleInput, "Quiz 1");
    await user.type(opensAtInput, "2026-12-05T10:00");
    await user.type(closesAtInput, "2026-12-05T11:00");
    await user.type(questionInput, "What is 1 + 1?");
    await user.type(option1Input, "1");
    await user.type(option2Input, "2");

    await user.click(screen.getByRole("button", { name: "Create Exam" }));

    await waitFor(() => {
      expect(mockedApi.createExam).toHaveBeenCalledWith(
        "Quiz 1",
        [
          {
            type: "single",
            question: "What is 1 + 1?",
            options: ["1", "2"],
            answer: 0,
            marks: 1,
          },
        ],
        new Date("2026-12-05T10:00").toISOString(),
        new Date("2026-12-05T11:00").toISOString(),
        null,
      );
    });

    await waitFor(() => expect(mockedApi.getExams).toHaveBeenCalledTimes(2));
    expect(titleInput).toHaveValue("");
    expect(opensAtInput).toHaveValue("");
    expect(closesAtInput).toHaveValue("");
    expect(questionInput).toHaveValue("");
    expect(option1Input).toHaveValue("");
    expect(option2Input).toHaveValue("");
    expect(storyInput).toHaveValue("");
    expect(await screen.findByText("Quiz 1")).toBeInTheDocument();
  });

  it("sends a non-empty story as text", async () => {
    const { user } = renderExamsPage();
    await waitFor(() => expect(mockedApi.getExams).toHaveBeenCalledTimes(1));

    await user.type(screen.getByLabelText("Exam title"), "Story Exam");
    await user.type(screen.getByLabelText("Question 1 text"), "What is 1 + 1?");
    await user.type(screen.getByLabelText("Question 1 option 1"), "1");
    await user.type(screen.getByLabelText("Question 1 option 2"), "2");
    await user.type(
      screen.getByLabelText("Story in markdown"),
      "Read the passage first.",
    );

    await user.click(screen.getByRole("button", { name: "Create Exam" }));

    await waitFor(() => {
      expect(mockedApi.createExam).toHaveBeenCalledWith(
        "Story Exam",
        [
          {
            type: "single",
            question: "What is 1 + 1?",
            options: ["1", "2"],
            answer: 0,
            marks: 1,
          },
        ],
        "",
        "",
        "Read the passage first.",
      );
    });
  });

  it("sends empty strings when Opens at and Closes at are left blank", async () => {
    const { user } = renderExamsPage();
    await waitFor(() => expect(mockedApi.getExams).toHaveBeenCalledTimes(1));

    await user.type(screen.getByLabelText("Exam title"), "Untimed Exam");
    await user.type(screen.getByLabelText("Question 1 text"), "What is 1 + 1?");
    await user.type(screen.getByLabelText("Question 1 option 1"), "1");
    await user.type(screen.getByLabelText("Question 1 option 2"), "2");

    await user.click(screen.getByRole("button", { name: "Create Exam" }));

    await waitFor(() => {
      expect(mockedApi.createExam).toHaveBeenCalledWith(
        "Untimed Exam",
        [
          {
            type: "single",
            question: "What is 1 + 1?",
            options: ["1", "2"],
            answer: 0,
            marks: 1,
          },
        ],
        "",
        "",
        null,
      );
    });
  });

  it("shows the error message and keeps field values when createExam rejects", async () => {
    mockedApi.createExam.mockRejectedValueOnce(
      new Error("Closes at must be after opens at"),
    );

    const { user } = renderExamsPage();
    await waitFor(() => expect(mockedApi.getExams).toHaveBeenCalledTimes(1));

    const titleInput = screen.getByLabelText("Exam title");
    const opensAtInput = screen.getByLabelText("Opens at");
    const closesAtInput = screen.getByLabelText("Closes at");
    const questionInput = screen.getByLabelText("Question 1 text");
    const option1Input = screen.getByLabelText("Question 1 option 1");
    const option2Input = screen.getByLabelText("Question 1 option 2");
    const storyInput = screen.getByLabelText("Story in markdown");

    await user.type(titleInput, "Broken Exam");
    await user.type(opensAtInput, "2026-12-05T12:00");
    await user.type(closesAtInput, "2026-12-05T10:00");
    await user.type(questionInput, "What is 1 + 1?");
    await user.type(option1Input, "1");
    await user.type(option2Input, "2");
    await user.type(storyInput, "Keep this story");

    await user.click(screen.getByRole("button", { name: "Create Exam" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("error");
    expect(alert).toHaveTextContent("Closes at must be after opens at");

    expect(titleInput).toHaveValue("Broken Exam");
    expect(opensAtInput).toHaveValue("2026-12-05T12:00");
    expect(closesAtInput).toHaveValue("2026-12-05T10:00");
    expect(questionInput).toHaveValue("What is 1 + 1?");
    expect(option1Input).toHaveValue("1");
    expect(option2Input).toHaveValue("2");
    expect(storyInput).toHaveValue("Keep this story");
    expect(mockedApi.getExams).toHaveBeenCalledTimes(1);
  });

  it("shows the error message when getExams rejects", async () => {
    mockedApi.getExams.mockRejectedValueOnce(new Error("Failed to load exams"));

    renderExamsPage();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("error");
    expect(alert).toHaveTextContent("Failed to load exams");
  });

  it("handles invalid question marks in ExamQuestionEditor and shows the server validation error", async () => {
    mockedApi.createExam.mockRejectedValueOnce(
      new Error("Each question must have positive marks"),
    );

    const { user } = renderExamsPage();
    await waitFor(() => expect(mockedApi.getExams).toHaveBeenCalledTimes(1));

    const titleInput = screen.getByLabelText("Exam title");
    const questionInput = screen.getByLabelText("Question 1 text");
    const option1Input = screen.getByLabelText("Question 1 option 1");
    const option2Input = screen.getByLabelText("Question 1 option 2");
    const marksInput = screen.getByLabelText("Question 1 marks");

    await user.type(titleInput, "Invalid Marks Exam");
    await user.type(questionInput, "What is 1 + 1?");
    await user.type(option1Input, "1");
    await user.type(option2Input, "2");
    await user.clear(marksInput);

    await user.click(screen.getByRole("button", { name: "Create Exam" }));

    await waitFor(() => {
      expect(mockedApi.createExam).toHaveBeenCalledWith(
        "Invalid Marks Exam",
        [
          {
            type: "single",
            question: "What is 1 + 1?",
            options: ["1", "2"],
            answer: 0,
            marks: Number.NaN,
          },
        ],
        "",
        "",
        null,
      );
    });

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("error");
    expect(alert).toHaveTextContent("Each question must have positive marks");
    expect(titleInput).toHaveValue("Invalid Marks Exam");
    expect(questionInput).toHaveValue("What is 1 + 1?");
  });
});
