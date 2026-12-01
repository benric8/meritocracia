import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { SESION_PORT } from '../../../domain/ports/sesion.port';
import { crearSesionPortMock } from '../../../testing/sesion-port.mock';
import { AuthStore } from '../stores/auth.store';
import { AuditoriaContextService } from './auditoria-context.service';
import { TokenRefreshService } from './token-refresh.service';

describe('TokenRefreshService', () => {
  let service: TokenRefreshService;
  let http: HttpTestingController;
  let sesion: ReturnType<typeof crearSesionPortMock>;
  let auditoria: { obtenerCabecerasHttp: ReturnType<typeof vi.fn> };
  let store: { actualizarToken: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    sesion = crearSesionPortMock();
    sesion.getToken = vi.fn(() => 'token-anterior');
    sesion.setToken = vi.fn();
    sesion.marcarTokenGenerado = vi.fn();
    auditoria = { obtenerCabecerasHttp: vi.fn(() => of(new HttpHeaders())) };
    store = { actualizarToken: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: SESION_PORT, useValue: sesion },
        { provide: AuditoriaContextService, useValue: auditoria },
        { provide: AuthStore, useValue: store },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    });
    service = TestBed.inject(TokenRefreshService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function solicitudRefresh() {
    return http.expectOne(req => req.url.includes('?token='));
  }

  it('comparte una renovación entre solicitudes y el diálogo de sesión', () => {
    const resultados = [vi.fn(), vi.fn(), vi.fn()];
    service.refrescarToken().subscribe(resultados[0]);
    service.refrescarToken().subscribe(resultados[1]);
    service.refrescarSesionUsuario().subscribe(resultados[2]);
    solicitudRefresh().flush({ codigo: '0000', data: { token: 'nuevo' } });
    resultados.forEach(resultado => expect(resultado).toHaveBeenCalledExactlyOnceWith('nuevo'));
    expect(sesion.setToken).toHaveBeenCalledExactlyOnceWith('nuevo');
    expect(store.actualizarToken).toHaveBeenCalledExactlyOnceWith('nuevo');
  });

  it('propaga el mismo error a todos y permite una renovación posterior', () => {
    const errores = [vi.fn(), vi.fn(), vi.fn()];
    errores.forEach(error => service.refrescarToken().subscribe({ error }));
    solicitudRefresh().flush({ descripcion: 'Renovación rechazada' }, { status: 401, statusText: 'Unauthorized' });
    errores.forEach(error => {
      expect(error).toHaveBeenCalledOnce();
      expect(error.mock.calls[0][0]).toBe(errores[0].mock.calls[0][0]);
      expect(error.mock.calls[0][0].message).toBe('Renovación rechazada');
    });
    const resultado = vi.fn();
    service.refrescarToken().subscribe(resultado);
    solicitudRefresh().flush({ codigo: '0000', data: { token: 'recuperado' } });
    expect(resultado).toHaveBeenCalledExactlyOnceWith('recuperado');
  });

  it('mantiene la renovación cuando se cancela la solicitud inicial', () => {
    const inicial = service.refrescarToken().subscribe();
    const resultado = vi.fn();
    service.refrescarToken().subscribe(resultado);
    inicial.unsubscribe();
    const peticion = solicitudRefresh();
    expect(peticion.cancelled).toBe(false);
    peticion.flush({ codigo: '0000', data: { token: 'nuevo' } });
    expect(resultado).toHaveBeenCalledExactlyOnceWith('nuevo');
  });

  it('usa cabeceras de respaldo si falla la auditoría', () => {
    auditoria.obtenerCabecerasHttp.mockReturnValue(throwError(() => new Error('Sin IP')));
    const resultado = vi.fn();
    service.refrescarToken().subscribe(resultado);
    const peticion = solicitudRefresh();
    expect(peticion.request.headers.get('X-Request-Usuario-Aplicativo')).toBe('SISTEMA');
    peticion.flush({ codigo: '0000', data: { token: 'nuevo' } });
    expect(resultado).toHaveBeenCalledExactlyOnceWith('nuevo');
  });

  it('no envía solicitudes sin token', () => {
    sesion.getToken = () => null;
    const error = vi.fn();
    service.refrescarToken().subscribe({ error });
    expect(error.mock.calls[0][0].message).toBe('Sin token para refrescar');
    http.expectNone(() => true);
  });
});
