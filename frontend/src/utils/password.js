export const PASSWORD_RULES_MESSAGE = 'La contraseña debe tener entre 8 y 30 caracteres, no contener espacios y contar con una mayúscula, una minúscula, un número y un carácter especial.';
export const PASSWORD_MIN_LENGTH_MESSAGE = 'La contraseña debe tener al menos 8 caracteres.';

export function hasMinimumPasswordLength(value) {
  return typeof value === 'string' && value.length >= 8;
}

export function isStrongPassword(value) {
  return hasMinimumPasswordLength(value) && value.length <= 30 && !/\s/.test(value)
    && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9\s]/.test(value);
}
