import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { tokenNiveles } from '../../../domain/commons/constants';
import { FichaValoracion } from '../../../domain/models/ficha-valoracion.model';
import { SESION_PORT } from '../../../domain/ports/sesion.port';
import { RubrosMaestroStore } from '../../stores/rubros-maestro.store';
import { FichaHttpAdapter } from './ficha-http.adapter';
import { FichaHttpContexto } from './ficha/ficha-http.contexto';

/**
 * Pruebas de la fachada y del contexto compartido: que cada operación llegue a su
 * grupo, use la sesión y el catálogo de rubros, y deje la ficha en memoria.
 */
describe('FichaHttpAdapter', () => {
  let adapter: FichaHttpAdapter;
  let http: HttpTestingController;
  const url = (ruta: string) => `${environment.urlApi}${ruta}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SESION_PORT,
          useValue: {
            getTokenNivel: () => tokenNiveles.NIVEL_OPCIONES,
            getIdUsuarioAlmacenado: () => 12,
          },
        },
        {
          provide: RubrosMaestroStore,
          useValue: {
            rubros: signal([
              { idRubro: 9, codigo: 'I' },
              { idRubro: 5, codigo: 'E' },
            ]),
          },
        },
      ],
    });
    adapter = TestBed.inject(FichaHttpAdapter);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it.each([0, 7.25])('usa el puntaje actualizado del API (%s), aunque exista otro en caché', (puntaje) => {
    const ctx = TestBed.inject(FichaHttpContexto);
    ctx.asegurarFichaEnMemoria('40').rubroAntiguedad!.titularidad.puntaje = 99;
    let ficha: FichaValoracion['rubroAntiguedad'];
    adapter.obtenerRubroAntiguedad('40').subscribe(r => ficha = r);
    http.expectOne(r => r.url === url('fichas-antiguedad')).flush({
      codigo: '0000', data: {
        antiguedad: {
          idFichaAntiguedad: 10, idFichaValoracion: 40, idDistritoJudicial: 1,
          idCargoMagistrado: 1, fechaJuramentacion: '2020-02-29', horaJuramentacion: '08:00',
          fechaCese: '2022-01-31', fechaReincorporacion: '2024-02-29',
          idPrimeraEspecialidad: 1, idSegundaEspecialidad: null,
          anios: 4, meses: 8, dias: 12, puntaje,
        }, periodoInmediato: null,
      },
    });
    http.expectOne(r => r.url === url('fichas-antiguedad/provisionalidad')).flush({
      codigo: '0000', data: { provisionalidades: [], suma: { anios: 1, meses: 2, dias: 3 } },
    });
    http.expectOne(r => r.url === url('fichas-antiguedad/colegiatura')).flush({
      codigo: '0000', data: { colegiaturas: [] },
    });
    expect(ficha!.titularidad.puntaje).toBe(puntaje);
    expect(ficha!.titularidad.tiempoTotal).toMatchObject({ anios: 4, meses: 8, dias: 12 });
    expect(ficha!.sumaProvisionalidades).toMatchObject({ anios: 1, meses: 2, dias: 3 });
  });

  it('obtiene un rubro con el registrador de la sesión y lo deja en memoria', () => {
    let rubro: unknown;
    adapter.obtenerRubroDocencia(' 40 ').subscribe((r) => (rubro = r));

    const req = http.expectOne((r) => r.url === url('fichas-docencia'));
    expect(req.request.params.get('ficha_valoracion_id')).toBe('40');
    expect(req.request.params.get('registrador_id')).toBe('12');
    req.flush({ codigo: '0000', descripcion: 'ok', data: { puntajeTotal: 3, detalle: [] } });

    expect(rubro).toEqual({ items: [], puntajeTotal: 3 });
  });

  it('al eliminar un ítem usa el id del rubro del catálogo y devuelve la ficha con el rubro', () => {
    let ficha: FichaValoracion | undefined;
    adapter.eliminarDocencia('40', '77').subscribe((f) => (ficha = f));

    const borrar = http.expectOne((r) => r.method === 'DELETE');
    expect(borrar.request.params.get('rubro_id')).toBe('9');
    borrar.flush({ codigo: '0000', descripcion: 'ok' });

    http
      .expectOne((r) => r.url === url('fichas-docencia'))
      .flush({ codigo: '0000', descripcion: 'ok', data: { puntajeTotal: 0, detalle: [] } });

    expect(ficha?.id).toBe('40');
    expect(ficha?.rubroDocencia).toEqual({ items: [], puntajeTotal: 0 });
  });

  it('si el rubro no está en el catálogo, falla sin llamar al API', () => {
    let error: unknown;
    adapter.eliminarDemerito('40', '77').subscribe({ error: (e) => (error = e) });

    expect(String((error as { detalle?: { mensaje?: string } })?.detalle?.mensaje ?? error)).toContain(
      'No se encontró el rubro J en el catálogo maestro.'
    );
  });

  it('sin sesión con perfil no llama al API', () => {
    TestBed.inject(SESION_PORT).getTokenNivel = () => null;
    let error: unknown;
    adapter.obtenerPuntajes('40').subscribe({ error: (e) => (error = e) });

    expect(error).toBeInstanceOf(Error);
  });
});
