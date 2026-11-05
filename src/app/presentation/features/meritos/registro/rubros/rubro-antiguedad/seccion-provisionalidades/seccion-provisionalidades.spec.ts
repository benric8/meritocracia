import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of, Subject } from 'rxjs';
import { MutarItemsRubroAntiguedadUseCase } from '../../../../../../../application/use-cases/meritos/mutar-items-rubro-antiguedad.use-case';
import { FichaValoracion } from '../../../../../../../domain/models/ficha-valoracion.model';
import { Provisionalidad } from '../../../../../../../domain/models/rubro-antiguedad.model';
import { TIEMPO_SERVICIO_CERO } from '../../../../../../../domain/models/tiempo-servicio.model';
import { ALERTAS_PORT } from '../../../../../../../domain/ports/alertas.port';
import { SeccionProvisionalidades } from './seccion-provisionalidades';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Firma = (...args: any[]) => any;

function provisionalidad(id: string): Provisionalidad {
  return {
    id,
    fechaInicio: '2010-01-01',
    fechaFin: '2011-01-01',
    tiempoTotal: TIEMPO_SERVICIO_CERO,
    cargoId: '1',
    cargoNombre: 'Juez',
    organoJurisdiccional: 'Corte',
    documento: 'R-1',
  };
}

interface SeccionInterna {
  abrir(existente?: Provisionalidad): void;
  eliminar(id: string): Promise<void>;
}

describe('SeccionProvisionalidades', () => {
  let fixture: ComponentFixture<SeccionProvisionalidades>;
  let seccion: SeccionInterna;
  let mutar: {
    upsertProvisionalidad: ReturnType<typeof vi.fn<Firma>>;
    eliminarProvisionalidad: ReturnType<typeof vi.fn<Firma>>;
  };
  let alertas: Record<'error' | 'exito' | 'confirmar', ReturnType<typeof vi.fn<Firma>>>;
  let guardarDialogo: Subject<unknown>;
  let cerrarDialogo: ReturnType<typeof vi.fn<Firma>>;
  let abrirDialogo: ReturnType<typeof vi.fn<Firma>>;
  const ficha = { id: 'f1' } as FichaValoracion;

  beforeEach(async () => {
    mutar = {
      upsertProvisionalidad: vi.fn<Firma>(() => of({ exito: true, ficha })),
      eliminarProvisionalidad: vi.fn<Firma>(() => of({ exito: true, ficha })),
    };
    alertas = {
      error: vi.fn<Firma>(() => Promise.resolve()),
      exito: vi.fn<Firma>(() => Promise.resolve()),
      confirmar: vi.fn<Firma>(() => Promise.resolve(true)),
    };
    guardarDialogo = new Subject();
    cerrarDialogo = vi.fn<Firma>();
    abrirDialogo = vi.fn<Firma>(() => ({
      componentInstance: { guardar: guardarDialogo },
      // Como en MatDialog: emite al cerrarse, no al abrir.
      afterClosed: () => new Subject<void>(),
      close: cerrarDialogo,
    }));

    await TestBed.configureTestingModule({
      imports: [SeccionProvisionalidades],
      providers: [
        { provide: MutarItemsRubroAntiguedadUseCase, useValue: mutar },
        { provide: ALERTAS_PORT, useValue: alertas },
        { provide: MatDialog, useValue: { open: abrirDialogo } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SeccionProvisionalidades);
    seccion = fixture.componentInstance as unknown as SeccionInterna;
    fixture.componentRef.setInput('fichaId', 'f1');
    fixture.componentRef.setInput('puedeEditar', true);
    fixture.componentRef.setInput('titularidadGuardada', true);
    fixture.componentRef.setInput('provisionalidades', [
      provisionalidad('15'),
      provisionalidad('tmp-1'),
    ]);
    fixture.detectChanges();
  });

  it('sin titularidad guardada avisa y no abre el formulario', () => {
    fixture.componentRef.setInput('titularidadGuardada', false);

    seccion.abrir();

    expect(alertas.error).toHaveBeenCalledWith('Titularidad pendiente', expect.anything());
    expect(abrirDialogo).not.toHaveBeenCalled();
  });

  it('sin permiso de edición no abre el formulario para agregar', () => {
    fixture.componentRef.setInput('puedeEditar', false);

    seccion.abrir();

    expect(abrirDialogo).not.toHaveBeenCalled();
  });

  it('guarda, avisa la ficha actualizada y cierra; ignora el doble clic mientras guarda', () => {
    const respuesta = new Subject<unknown>();
    mutar.upsertProvisionalidad.mockReturnValue(respuesta);
    const fichas: FichaValoracion[] = [];
    fixture.componentInstance.fichaActualizada.subscribe((f) => fichas.push(f));

    seccion.abrir();
    guardarDialogo.next({ ...provisionalidad('tmp-2') });
    guardarDialogo.next({ ...provisionalidad('tmp-2') });
    expect(mutar.upsertProvisionalidad).toHaveBeenCalledTimes(1);

    respuesta.next({ exito: true, ficha });
    respuesta.complete();

    expect(fichas).toEqual([ficha]);
    expect(cerrarDialogo).toHaveBeenCalled();
  });

  it('si el guardado falla, avisa y deja el formulario abierto', () => {
    mutar.upsertProvisionalidad.mockReturnValue(of({ exito: false, mensaje: 'x' }));

    seccion.abrir();
    guardarDialogo.next({ ...provisionalidad('tmp-2') });

    expect(alertas.error).toHaveBeenCalledWith(
      'No se pudo guardar la provisionalidad',
      expect.anything(),
    );
    expect(cerrarDialogo).not.toHaveBeenCalled();
  });

  it('eliminar un ítem guardado llama al backend y avisa la ficha', async () => {
    const fichas: FichaValoracion[] = [];
    fixture.componentInstance.fichaActualizada.subscribe((f) => fichas.push(f));

    await seccion.eliminar('15');

    expect(mutar.eliminarProvisionalidad).toHaveBeenCalledWith('f1', '15');
    expect(fichas).toEqual([ficha]);
  });

  it('eliminar un ítem aún no guardado solo cambia la lista en pantalla', async () => {
    const listas: Provisionalidad[][] = [];
    fixture.componentInstance.provisionalidadesLocales.subscribe((l) => listas.push(l));

    await seccion.eliminar('tmp-1');

    expect(mutar.eliminarProvisionalidad).not.toHaveBeenCalled();
    expect(listas).toEqual([[provisionalidad('15')]]);
  });

  it('si no confirma, no elimina', async () => {
    alertas.confirmar.mockResolvedValue(false);

    await seccion.eliminar('15');

    expect(mutar.eliminarProvisionalidad).not.toHaveBeenCalled();
  });
});
