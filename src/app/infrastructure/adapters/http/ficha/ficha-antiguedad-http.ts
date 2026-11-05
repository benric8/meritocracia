import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import {
  crearRubroAntiguedadVacio,
  FichaValoracion,
} from '../../../../domain/models/ficha-valoracion.model';
import {
  Colegiatura,
  PeriodoNivelAnterior,
  Provisionalidad,
  RubroAntiguedad,
  TitularidadActual,
} from '../../../../domain/models/rubro-antiguedad.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarAntiguedadItemResponse,
  GuardarColegiaturaResponse,
  GuardarPeriodoInmediatoResponse,
  GuardarProvisionalidadResponse,
  GuardarTitularidadResponse,
  ObtenerAntiguedadResponse,
  ObtenerColegiaturasResponse,
  ObtenerProvisionalidadesResponse,
} from '../../../dto/remote/FichaAntiguedadResponse.dto';
import {
  aplicarPeriodoEnFicha,
  aplicarTitularidadEnFicha,
  esIdPersistidoApi,
  toColegiaturasDesdeDetalle,
  toGuardarColegiaturaRequestDto,
  toGuardarPeriodoInmediatoRequestDto,
  toGuardarProvisionalidadRequestDto,
  toGuardarTitularidadRequestDto,
  toProvisionalidadesDesdeDetalle,
  toRubroAntiguedadDesdeDetalle,
} from '../../../mappers/ficha-antiguedad.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Rubro B — Antigüedad: titularidad, periodo anterior, provisionalidades y colegiaturas. */
@Injectable({ providedIn: 'root' })
export class FichaAntiguedadHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroAntiguedad(fichaId: string): Observable<RubroAntiguedad> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const id = fichaId.trim();
    if (!id) {
      return throwError(
        () =>
          new ErrorNegocioApi({
            mensaje: 'Identificador de ficha no válido.',
          }),
      );
    }

    let registradorId: number;
    try {
      registradorId = this.ctx.obtenerRegistradorId();
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams()
      .set('ficha_valoracion_id', id)
      .set('registrador_id', String(registradorId));

    return this.ctx.http
      .get<ObtenerAntiguedadResponse>(`${this.ctx.baseUrl}${fichaEndpoints.ANTIGUEDAD}`, { params })
      .pipe(
        switchMap((respuesta) => {
          assertRespuestaExitosa(respuesta);
          if (!respuesta.data) {
            throw new ErrorNegocioApi({
              mensaje: 'El servidor no devolvió el rubro de antigüedad.',
            });
          }
          const detalle = toRubroAntiguedadDesdeDetalle(respuesta.data);
          const puntajeOficial =
            this.ctx.fichasEnMemoria.get(id)?.rubroAntiguedad?.titularidad.puntaje ?? 0;
          const rubro: RubroAntiguedad = {
            ...detalle,
            titularidad: {
              ...detalle.titularidad,
              puntaje: puntajeOficial || detalle.titularidad.puntaje,
            },
          };
          // Sin titularidad no hay provisionalidades ni colegiaturas que consultar.
          if (!rubro.id) {
            return of(rubro);
          }
          return forkJoin({
            provisionales: this.listarProvisionalidades(id, registradorId),
            colegiaturas: this.listarColegiaturas(id, registradorId),
          }).pipe(
            map(({ provisionales, colegiaturas }) => ({
              ...rubro,
              ...provisionales,
              colegiaturas,
            })),
          );
        }),
        map((rubro) => {
          this.ctx.conRubro('rubroAntiguedad', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el rubro de antigüedad.'),
      );
  }

  guardarTitularidad(
    fichaId: string,
    data: TitularidadActual,
    antiguedadId?: string | null,
  ): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    let body;
    try {
      body = toGuardarTitularidadRequestDto(fichaId, data);
    } catch (error) {
      return throwError(() => error);
    }

    const idAntiguedad = antiguedadId?.trim() ?? '';
    const url = idAntiguedad
      ? `${this.ctx.baseUrl}${fichaEndpoints.antiguedadPorId(idAntiguedad)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.ANTIGUEDAD}`;

    const request$ = idAntiguedad
      ? this.ctx.http.put<GuardarTitularidadResponse>(url, body)
      : this.ctx.http.post<GuardarTitularidadResponse>(url, body);

    return request$.pipe(
      map((respuesta) => {
        assertRespuestaExitosa(respuesta);
        if (!respuesta.data) {
          throw new ErrorNegocioApi({
            mensaje: idAntiguedad
              ? 'El servidor no devolvió la titularidad actualizada.'
              : 'El servidor no devolvió la antigüedad guardada.',
          });
        }
        const ficha = this.ctx.asegurarFichaEnMemoria(fichaId);
        return this.ctx.guardarEnMemoria(aplicarTitularidadEnFicha(ficha, data, respuesta.data));
      }),
      mapearAErrorNegocioApi(
        idAntiguedad
          ? 'No se pudo actualizar la titularidad.'
          : 'No se pudo guardar la titularidad.',
      ),
    );
  }

  guardarPeriodoNivelAnterior(
    fichaId: string,
    data: PeriodoNivelAnterior,
  ): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const ficha = this.ctx.asegurarFichaEnMemoria(fichaId);
    const antiguedadId = ficha.rubroAntiguedad?.id?.trim() ?? '';
    if (!antiguedadId) {
      return throwError(
        () =>
          new ErrorNegocioApi({
            mensaje:
              'Guarde primero la titularidad antes de registrar el periodo inmediato anterior.',
          }),
      );
    }

    let body;
    try {
      body = toGuardarPeriodoInmediatoRequestDto(antiguedadId, data);
    } catch (error) {
      return throwError(() => error);
    }

    const periodoId = data.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(periodoId);
    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.periodoInmediatoPorId(periodoId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.PERIODO_INMEDIATO}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarPeriodoInmediatoResponse>(url, body)
      : this.ctx.http.post<GuardarPeriodoInmediatoResponse>(url, body);

    return request$.pipe(
      map((respuesta) => {
        assertRespuestaExitosa(respuesta);
        if (!respuesta.data) {
          throw new ErrorNegocioApi({
            mensaje: esActualizacion
              ? 'El servidor no devolvió el periodo actualizado.'
              : 'El servidor no devolvió el periodo guardado.',
          });
        }
        return this.ctx.guardarEnMemoria(aplicarPeriodoEnFicha(ficha, data, respuesta.data));
      }),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar el periodo de nivel anterior.'
          : 'No se pudo guardar el periodo de nivel anterior.',
      ),
    );
  }

  upsertProvisionalidad(fichaId: string, item: Provisionalidad): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const ficha = this.ctx.asegurarFichaEnMemoria(fichaId);
    const antiguedadId = ficha.rubroAntiguedad?.id?.trim() ?? '';
    if (!antiguedadId) {
      return throwError(
        () =>
          new ErrorNegocioApi({
            mensaje: 'Guarde primero la titularidad antes de registrar provisionalidades.',
          }),
      );
    }

    let body;
    try {
      body = toGuardarProvisionalidadRequestDto(antiguedadId, item);
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);
    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.provisionalidadPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.PROVISIONALIDAD}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarProvisionalidadResponse>(url, body)
      : this.ctx.http.post<GuardarProvisionalidadResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.refrescarProvisionalidades(fichaId);
      }),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar la provisionalidad.'
          : 'No se pudo guardar la provisionalidad.',
      ),
    );
  }

  eliminarProvisionalidad(fichaId: string, itemId: string): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const idItem = itemId?.trim() ?? '';
    if (!esIdPersistidoApi(idItem)) {
      return throwError(
        () =>
          new ErrorNegocioApi({
            mensaje: 'Identificador de provisionalidad no válido.',
          }),
      );
    }

    const url = `${this.ctx.baseUrl}${fichaEndpoints.provisionalidadPorId(idItem)}`;

    return this.ctx.http.delete<EliminarAntiguedadItemResponse>(url).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.refrescarProvisionalidades(fichaId);
      }),
      mapearAErrorNegocioApi('No se pudo eliminar la provisionalidad.'),
    );
  }

  upsertColegiatura(fichaId: string, item: Colegiatura): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const ficha = this.ctx.asegurarFichaEnMemoria(fichaId);
    const antiguedadId = ficha.rubroAntiguedad?.id?.trim() ?? '';
    if (!antiguedadId) {
      return throwError(
        () =>
          new ErrorNegocioApi({
            mensaje: 'Guarde primero la titularidad antes de registrar colegiaturas.',
          }),
      );
    }

    let body;
    try {
      body = toGuardarColegiaturaRequestDto(antiguedadId, item);
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);
    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.colegiaturaPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.COLEGIATURA}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarColegiaturaResponse>(url, body)
      : this.ctx.http.post<GuardarColegiaturaResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.refrescarColegiaturas(fichaId);
      }),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar la colegiatura.'
          : 'No se pudo guardar la colegiatura.',
      ),
    );
  }

  eliminarColegiatura(fichaId: string, itemId: string): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const idItem = itemId?.trim() ?? '';
    if (!esIdPersistidoApi(idItem)) {
      return throwError(
        () =>
          new ErrorNegocioApi({
            mensaje: 'Identificador de colegiatura no válido.',
          }),
      );
    }

    const url = `${this.ctx.baseUrl}${fichaEndpoints.colegiaturaPorId(idItem)}`;

    return this.ctx.http.delete<EliminarAntiguedadItemResponse>(url).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.refrescarColegiaturas(fichaId);
      }),
      mapearAErrorNegocioApi('No se pudo eliminar la colegiatura.'),
    );
  }

  private listarProvisionalidades(
    fichaId: string,
    registradorId: number,
  ): Observable<Pick<RubroAntiguedad, 'provisionalidades' | 'sumaProvisionalidades'>> {
    const params = new HttpParams()
      .set('ficha_valoracion_id', fichaId.trim())
      .set('registrador_id', String(registradorId));

    return this.ctx.http
      .get<ObtenerProvisionalidadesResponse>(
        `${this.ctx.baseUrl}${fichaEndpoints.PROVISIONALIDAD}`,
        { params },
      )
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          return toProvisionalidadesDesdeDetalle(respuesta.data);
        }),
      );
  }

  private listarColegiaturas(fichaId: string, registradorId: number): Observable<Colegiatura[]> {
    const params = new HttpParams()
      .set('ficha_valoracion_id', fichaId.trim())
      .set('registrador_id', String(registradorId));

    return this.ctx.http
      .get<ObtenerColegiaturasResponse>(`${this.ctx.baseUrl}${fichaEndpoints.COLEGIATURA}`, {
        params,
      })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          return toColegiaturasDesdeDetalle(respuesta.data);
        }),
      );
  }

  /** POST/PUT/DELETE no devuelven el registro: se vuelve a leer la lista vigente y su suma. */
  private refrescarProvisionalidades(fichaId: string): Observable<FichaValoracion> {
    return this.listarProvisionalidades(fichaId, this.ctx.obtenerRegistradorId()).pipe(
      map((provisionales) => {
        const ficha = this.ctx.asegurarFichaEnMemoria(fichaId);
        return this.ctx.guardarEnMemoria({
          ...ficha,
          rubroAntiguedad: {
            ...(ficha.rubroAntiguedad ?? crearRubroAntiguedadVacio()),
            ...provisionales,
          },
          actualizadoEn: new Date().toISOString(),
        });
      }),
    );
  }

  /** POST/PUT/DELETE no devuelven el registro: se vuelve a leer la lista vigente. */
  private refrescarColegiaturas(fichaId: string): Observable<FichaValoracion> {
    return this.listarColegiaturas(fichaId, this.ctx.obtenerRegistradorId()).pipe(
      map((colegiaturas) => {
        const ficha = this.ctx.asegurarFichaEnMemoria(fichaId);
        return this.ctx.guardarEnMemoria({
          ...ficha,
          rubroAntiguedad: {
            ...(ficha.rubroAntiguedad ?? crearRubroAntiguedadVacio()),
            colegiaturas,
          },
          actualizadoEn: new Date().toISOString(),
        });
      }),
    );
  }
}
