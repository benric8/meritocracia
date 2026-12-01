import { CalculoTiempoTitularParams } from '../models/tiempo-servicio.model';

function esFechaCalendario(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [anio, mes, dia] = valor.split('-').map(Number);
  const fecha = new Date(0);
  fecha.setUTCFullYear(anio, mes - 1, dia);
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/** Valida la cronología; el servidor determina los tiempos y el puntaje al corte. */
export function validarFechasTitularidad(params: CalculoTiempoTitularParams): string | null {
  const { fechaJuramentacion: inicio, fechaValoracion: corte, fechaCese: cese, fechaReincorporacion: retorno } = params;
  if (![inicio, corte, cese, retorno].filter((fecha): fecha is string => !!fecha).every(esFechaCalendario) || !inicio || !corte) {
    return 'Indique fechas de calendario válidas para la titularidad y la valoración.';
  }
  if (inicio > corte) return 'La juramentación no puede ser posterior a la fecha de valoración.';
  if (cese && cese < inicio) return 'El cese no puede ser anterior a la juramentación.';
  if (retorno && !cese) return 'Indique la fecha de cese antes de la reincorporación.';
  if (retorno && cese && retorno < cese) return 'La reincorporación no puede ser anterior al cese.';
  return null;
}
