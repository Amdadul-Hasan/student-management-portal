// Row of the labs table.
export interface Lab {
  id: number;
  semester_id: number;
  phase: string;
  number: number;
  title: string;
  topics: string;
  week: number | null;
}

// Row of the materials table.
export interface Material {
  id: number;
  lab_id: number | null;
  category: string;
  title: string;
  url: string;
  position: number;
}
