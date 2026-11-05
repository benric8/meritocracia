import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import {
  AsistenciaEventoAcademico,
  RubroAsistenciasEventos,
} from '../../../../domain/models/rubro-asistencias-eventos.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarAsistenciaEventoResponse,
  GuardarAsistenciaEventoResponse,
  ObtenerAsistenciasEventosResponse,
} from '../../../dto/remote/FichaAsistenciasEventosResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarAsistenciaEventoRequestDto,
  toRubroAsistenciasEventosDesdeDetalle,
} from '../../../mappers/ficha-asistencias-eventos.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Subrubro E5 — Asistencia a eventos académicos. */
@Injectable({ providedIn: 'root' })
export class FichaAsistenciasEventosHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroAsistenciasEventos(fichaId: string): Observable<RubroAsistenciasEventos> {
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
      .get<ObtenerAsistenciasEventosResponse>(
        `${this.ctx.baseUrl}${fichaEndpoints.ASISTENCIAS_EVENTOS}`,
        { params },
      )
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const rubro = toRubroAsistenciasEventosDesdeDetalle(respuesta.data);
          this.ctx.conRubro('rubroAsistenciasEventos', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el subrubro E5.'),
      );
  }

  upsertAsistenciaEvento(
    fichaId: string,
    item: AsistenciaEventoAcademico,
  ): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);

    let body;
    try {
      body = toGuardarAsistenciaEventoRequestDto(
        fichaId,
        item,
        this.ctx.idRubro('E'),
        !esActualizacion,
      );
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.asistenciaEventoPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.ASISTENCIAS_EVENTOS}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarAsistenciaEventoResponse>(url, body)
      : this.ctx.http.post<GuardarAsistenciaEventoResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroAsistenciasEventos(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroAsistenciasEventos', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar la asistencia al evento.'
          : 'No se pudo guardar la asistencia al evento.',
      ),
    );
  }

  eliminarAsistenciaEvento(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de asistencia no válido.',
          }),
      );
    }

    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('E');
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams().set('rubro_id', String(rubroId));
    const url = `${this.ctx.baseUrl}${fichaEndpoints.asistenciaEventoPorId(idItem)}`;

    return this.ctx.http.delete<EliminarAsistenciaEventoResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroAsistenciasEventos(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroAsistenciasEventos', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar la asistencia al evento.'),
    );
  }
}
