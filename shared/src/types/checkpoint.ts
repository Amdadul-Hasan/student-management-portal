export interface CheckpointRow {
  id: number;
  semester_id: number;
  name: string;
  position: number;
}

export interface RubricItemRow {
  id: number;
  checkpoint_id: number;
  name: string;
  max_marks: number;
  position: number;
}

export interface CheckpointMarkRow {
  id: number;
  rubric_item_id: number;
  student_id: number;
  marks: number;
}

export interface CheckpointCommentRow {
  id: number;
  checkpoint_id: number;
  student_id: number;
  comment: string;
}
