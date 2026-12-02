/**
 * PostgREST / Postgres errors → Spanish messages that say how to fix the problem. Internal
 * details (SQL, constraint names) never reach the user.
 */
export interface DbError {
  code?: string | undefined;
  message?: string | undefined;
  details?: string | null | undefined;
}

export interface DbErrorResult {
  message: string;
  /** Field to highlight, when the error points to one. */
  field?: string;
}

const POSTGRES_MESSAGE =
  /^(new row|duplicate key|insert or update|update or delete|null value|permission denied|invalid input|value too long|date\/time|column|relation|could not|JSON object)/i;

const GENERIC =
  'No pudimos guardar los cambios. Intenta de nuevo; si sigue fallando, avisa al administrador.';

function constraintName(error: DbError): string | undefined {
  const text = `${error.message ?? ''} ${error.details ?? ''}`;
  return /constraint "([^"]+)"/.exec(text)?.[1];
}

/**
 * @param constraints messages per constraint name, optionally tied to a form field.
 */
export function dbErrorMessage(
  error: DbError,
  constraints: Readonly<Record<string, DbErrorResult>> = {},
): DbErrorResult {
  const name = constraintName(error);
  if (name && constraints[name]) return constraints[name];
  // Messages raised by our own triggers are Spanish and meant for users; Postgres' own
  // messages are English and technical.
  if (error.message && !POSTGRES_MESSAGE.test(error.message) && error.code !== 'PGRST116') {
    if (error.code && /^(23|42501|P0001)/.test(error.code)) return { message: error.message };
  }

  switch (error.code) {
    case '23505':
      return {
        message:
          'Ya existe un registro con esos datos. Revisa los campos únicos (código, nombre o placa).',
      };
    case '23503':
      return error.message?.includes('update or delete')
        ? { message: 'No se puede borrar: otros registros lo usan. Archívalo en su lugar.' }
        : {
            message: 'Uno de los datos elegidos ya no existe. Recarga la página y elige de nuevo.',
          };
    case '23514':
      return {
        message:
          'Algún dato no cumple las reglas del catálogo. Revisa los valores e intenta de nuevo.',
      };
    case '23502':
      return { message: 'Falta un dato obligatorio.' };
    case '22P02':
    case '22007':
    case '22008':
      return { message: 'Algún dato tiene un formato no válido.' };
    case '42501':
      return { message: 'No tienes permiso para hacer este cambio.' };
    case 'PGRST116':
      return { message: 'No encontramos el registro o no tienes permiso para cambiarlo.' };
    case undefined:
    default:
      return { message: GENERIC };
  }
}
