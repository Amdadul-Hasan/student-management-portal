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

// Lab with its ordered materials (GET /api/labs).
export interface LabWithMaterials extends Lab {
  materials: Material[];
}

// Body of PUT /api/labs/:id.
export interface LabUpdateInput {
  title: string;
  week: number | null;
  topics: string;
}

// Body of POST /api/materials.
export interface MaterialCreateInput {
  lab_id: number | null;
  category: string;
  title: string;
  url: string;
}

// Body of PUT /api/materials/:id.
export interface MaterialUpdateInput {
  category: string;
  title: string;
  url: string;
}

// Body of PUT /api/materials/order.
export interface MaterialReorderInput {
  lab_id: number | null;
  material_ids: number[];
}

// DELETE /api/materials/:id
export interface DeleteMaterialResult {
  deleted: true;
}
