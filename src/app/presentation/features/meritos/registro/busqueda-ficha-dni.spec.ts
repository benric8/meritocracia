import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ObtenerDatosSigaJuezUseCase } from '../../../../application/use-cases/meritos/obtener-datos-siga-juez.use-case';
import { ObtenerFichaUseCase } from '../../../../application/use-cases/meritos/obtener-ficha.use-case';
import { ResolverFichaDelCicloUseCase } from '../../../../application/use-cases/meritos/resolver-ficha-del-ciclo.use-case';
import { BusquedaFichaDni } from './busqueda-ficha-dni';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Firma = (...args: any[]) => any;

describe('BusquedaFichaDni', () => {
  let busqueda: BusquedaFichaDni;
  let resolver: ReturnType<typeof vi.fn<Firma>>;
  let siga: ReturnType<typeof vi.fn<Firma>>;
  let obtenerFicha: ReturnType<typeof vi.fn<Firma>>;
  const sigaOk = { exito: true, datos: { nombreCompleto: 'X', foto: '' } };
  const fichaOk = { exito: true, ficha: { id: '40' } };

  const resultado = (r: unknown) => resolver.mockReturnValue(of({ exito: true, resultado: r }));

  beforeEach(() => {
    resolver = vi.fn<Firma>();
    siga = vi.fn<Firma>(() => of(sigaOk));
    obtenerFicha = vi.fn<Firma>(() => of(fichaOk));
    TestBed.configureTestingModule({
      providers: [
        { provide: ResolverFichaDelCicloUseCase, useValue: { ejecutar: resolver } },
        { provide: ObtenerDatosSigaJuezUseCase, useValue: { ejecutar: siga } },
        { provide: ObtenerFichaUseCase, useValue: { ejecutar: obtenerFicha } },
      ],
    });
    busqueda = TestBed.inject(BusquedaFichaDni);
  });

  it('si no se pudo resolver el flujo, lo informa sin consultar nada más', async () => {
    const error = { exito: false, mensaje: 'caído' };
    resolver.mockReturnValue(of(error));

    expect(await firstValueFrom(busqueda.buscar('1', 'fv'))).toEqual({
      tipo: 'SIN_RESOLVER',
      error,
    });
    expect(siga).not.toHaveBeenCalled();
    expect(obtenerFicha).not.toHaveBeenCalled();
  });

  it('NUEVA: solo consulta SIGA', async () => {
    resultado({ tipo: 'NUEVA' });

    expect(await firstValueFrom(busqueda.buscar('45871293', 'fv'))).toEqual({
      tipo: 'NUEVA',
      siga: sigaOk,
    });
    expect(resolver).toHaveBeenCalledWith('45871293', 'fv');
    expect(siga).toHaveBeenCalledWith('45871293');
    expect(obtenerFicha).not.toHaveBeenCalled();
  });

  it('NUEVA_CON_PREVIA: consulta SIGA y la ficha anterior', async () => {
    resultado({ tipo: 'NUEVA_CON_PREVIA', fichaPreviaId: '30' });

    expect(await firstValueFrom(busqueda.buscar('1', 'fv'))).toEqual({
      tipo: 'NUEVA_CON_PREVIA',
      siga: sigaOk,
      previa: fichaOk,
      fichaPreviaId: '30',
    });
    expect(obtenerFicha).toHaveBeenCalledWith('30');
  });

  it('EDITABLE y BLOQUEADA: traen la ficha del ciclo, sin SIGA', async () => {
    resultado({ tipo: 'BLOQUEADA', fichaId: '40' });

    expect(await firstValueFrom(busqueda.buscar('1', 'fv'))).toEqual({
      tipo: 'BLOQUEADA',
      fichaId: '40',
      obtencion: fichaOk,
    });
    expect(siga).not.toHaveBeenCalled();
  });

  it('ASIGNADO_A_OTRO: no consulta nada más', async () => {
    resultado({ tipo: 'ASIGNADO_A_OTRO', fichaId: '42' });

    expect(await firstValueFrom(busqueda.buscar('1', 'fv'))).toEqual({ tipo: 'ASIGNADO_A_OTRO' });
    expect(siga).not.toHaveBeenCalled();
    expect(obtenerFicha).not.toHaveBeenCalled();
  });
});
