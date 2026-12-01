import { validarFechasTitularidad } from './fechas-titularidad';

describe('Fechas de titularidad', () => {
  const base = { fechaJuramentacion: '2020-02-29', fechaValoracion: '2026-11-12' };

  it.each([
    {},
    { fechaValoracion: '2020-02-29' },
    { fechaCese: '2022-01-31' },
    { fechaCese: '2022-01-31', fechaReincorporacion: '2024-02-29' },
    // El API resuelve el corte si hay acontecimientos posteriores a la valoración.
    { fechaCese: '2027-01-01', fechaReincorporacion: '2027-06-01' },
  ])('admite fechas válidas sin calcular tiempos ni puntajes: %j', (cambios) => {
    expect(validarFechasTitularidad({ ...base, ...cambios })).toBeNull();
  });

  it.each([
    { fechaJuramentacion: '2023-02-29' },
    { fechaValoracion: '2026-04-31' },
    { fechaCese: '2022-13-01' },
    { fechaJuramentacion: '2027-01-01' },
    { fechaCese: '2019-12-31' },
    { fechaReincorporacion: '2024-01-01' },
    { fechaCese: '2024-01-01', fechaReincorporacion: '2023-12-31' },
  ])('rechaza fechas imposibles o cronología inválida: %j', (cambios) => {
    expect(validarFechasTitularidad({ ...base, ...cambios })).toBeTypeOf('string');
  });
});
