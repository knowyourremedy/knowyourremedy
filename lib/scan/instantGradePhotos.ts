export const INSTANT_GRADE_PHOTO_ERROR = 'Add all 3 photos';

function isPhotoFile(value: unknown): value is File {
  return typeof File !== 'undefined' && value instanceof File && value.size > 0;
}

/** Front, ingredients, and facts are all required before an instant grade is saved. */
export function instantGradePhotosReady(front: unknown, ingredients: unknown, facts: unknown): boolean {
  return isPhotoFile(front) && isPhotoFile(ingredients) && isPhotoFile(facts);
}
