export interface ApiSuccess<T> {
  success: true;
  data: T;
  error: null;
}

export interface ApiFailure {
  success: false;
  data: null;
  error: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

// Many endpoints used to return `{ ok: true }`; they now return it as `data`.
export interface OkResult {
  ok: true;
}
