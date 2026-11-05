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
