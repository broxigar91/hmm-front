import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetails } from '../models/hmm.models';

const CODE_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'El correo o la contraseña no son correctos.',
  UNAUTHORIZED: 'Tu sesión ha expirado. Vuelve a iniciar sesión.',
  EMAIL_ALREADY_EXISTS: 'Ya existe una cuenta con ese correo electrónico.',
  INVALID_CURRENT_PASSWORD: 'La contraseña actual no es correcta.',
  INVALID_AVATAR_FILE: 'La imagen debe ser PNG, JPEG o WebP y no superar 2 MB.',
  NOT_HOME_MEMBER: 'No perteneces a este hogar.',
  ECONOMY_ACCESS_DENIED: 'No tienes acceso a esta economía.',
  USER_NOT_FOUND: 'No existe ningún usuario registrado con ese correo.',
  USER_ALREADY_MEMBER: 'Este usuario ya forma parte del hogar.',
  MEMBER_HAS_ASSIGNED_TASKS:
    'No puedes quitar a este miembro porque tiene tareas asignadas en el hogar.',
  CANNOT_REMOVE_LAST_MEMBER: 'No puedes quitar al único miembro del hogar.',
  ASSIGNEE_NOT_HOME_MEMBER: 'La persona asignada debe ser miembro del hogar.',
  ECONOMY_ALREADY_EXISTS: 'Ya existe una economía para este usuario u hogar.',
  PRODUCT_NOT_FOUND: 'El producto seleccionado no existe.',
  PRODUCT_IN_USE:
    'No se puede eliminar este producto porque está en una receta o lista de la compra.',
  DUPLICATE_INGREDIENT: 'No puedes repetir el mismo ingrediente en una receta.',
  INVALID_INGREDIENT_AMOUNT:
    'Cada ingrediente debe tener gramos o unidades mayores que 0.',
  VALIDATION_ERROR: 'Revisa los campos del formulario.',
};

export function extractApiErrorMessage(
  err: unknown,
  fallback = 'No se pudo completar la operación. Inténtalo de nuevo.',
): string {
  if (!(err instanceof HttpErrorResponse)) {
    return fallback;
  }

  if (err.status === 0) {
    return 'No se pudo conectar con el servidor. Comprueba tu conexión o que la API esté en marcha.';
  }

  const problem = err.error as ProblemDetails | null | undefined;
  if (problem && typeof problem === 'object') {
    if (problem.code && CODE_MESSAGES[problem.code]) {
      return CODE_MESSAGES[problem.code];
    }
    if (problem.detail) {
      return problem.detail;
    }
    if (problem.errors) {
      const firstError = Object.values(problem.errors).flat()[0];
      if (firstError) return firstError;
    }
  }

  return fallback;
}

export function extractApiErrorCode(err: unknown): string | undefined {
  if (!(err instanceof HttpErrorResponse)) return undefined;
  const problem = err.error as ProblemDetails | null | undefined;
  return problem?.code;
}
