import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import { Distincion, RubroDistincion } from '../../../../domain/models/rubro-distincion.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarDistincionResponse,
  GuardarDistincionResponse,
  ObtenerDistincionesResponse,
} from '../../../dto/remote/FichaDistincionResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarDistincionRequestDto,
  toRubroDistincionDesdeDetalle,
} from '../../../mappers/ficha-distincion.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Rubro H — Distinciones. */
@Injectable({ providedIn: 'root' })
export class FichaDistincionHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroDistincion(fichaId: string): Observable<RubroDistincion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const id = fichaId?.trim() ?? '';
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
      .get<ObtenerDistincionesResponse>(`${this.ctx.baseUrl}${fichaEndpoints.DISTINCIONES}`, {
        params,
      })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const lineas = toRubroDistincionDesdeDetalle(respuesta.data);
          const puntajeOficial =
            this.ctx.fichasEnMemoria.get(id)?.rubroDistincion?.puntajeTotal ?? 0;
          const rubro: RubroDistincion = {
            items: lineas.items,
            puntajeTotal: puntajeOficial || lineas.puntajeTotal,
          };
          this.ctx.conRubro('rubroDistincion', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el rubro de distinciones.'),
      );
  }

  upsertDistincion(fichaId: string, item: Distincion): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);

    let body;
    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('H');
      body = toGuardarDistincionRequestDto(fichaId, item, rubroId, !esActualizacion);
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.distincionPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.DISTINCIONES}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarDistincionResponse>(url, body)
      : this.ctx.http.post<GuardarDistincionResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroDistincion(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroDistincion', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar la distinción.'
          : 'No se pudo guardar la distinción.',
      ),
    );
  }

  eliminarDistincion(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de distinción no válido.',
          }),
      );
    }

    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('H');
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams().set('rubro_id', String(rubroId));
    const url = `${this.ctx.baseUrl}${fichaEndpoints.distincionPorId(idItem)}`;

    return this.ctx.http.delete<EliminarDistincionResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroDistincion(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroDistincion', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar la distinción.'),
    );
  }
}
