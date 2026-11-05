import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import { Demerito, RubroDemerito } from '../../../../domain/models/rubro-demerito.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarDemeritoResponse,
  GuardarDemeritoResponse,
  ObtenerDemeritosResponse,
} from '../../../dto/remote/FichaDemeritoResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarDemeritoRequestDto,
  toRubroDemeritoDesdeDetalle,
} from '../../../mappers/ficha-demerito.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Rubro J — Deméritos. */
@Injectable({ providedIn: 'root' })
export class FichaDemeritoHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroDemerito(fichaId: string): Observable<RubroDemerito> {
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
      .get<ObtenerDemeritosResponse>(`${this.ctx.baseUrl}${fichaEndpoints.DEMERITOS}`, { params })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const rubro = toRubroDemeritoDesdeDetalle(respuesta.data);
          this.ctx.conRubro('rubroDemerito', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el rubro de deméritos.'),
      );
  }

  upsertDemerito(fichaId: string, item: Demerito): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);

    let body;
    try {
      body = toGuardarDemeritoRequestDto(fichaId, item, this.ctx.idRubro('J'), !esActualizacion);
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.demeritoPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.DEMERITOS}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarDemeritoResponse>(url, body)
      : this.ctx.http.post<GuardarDemeritoResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroDemerito(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroDemerito', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion ? 'No se pudo actualizar el demérito.' : 'No se pudo guardar el demérito.',
      ),
    );
  }

  eliminarDemerito(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de demérito no válido.',
          }),
      );
    }

    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('J');
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams().set('rubro_id', String(rubroId));
    const url = `${this.ctx.baseUrl}${fichaEndpoints.demeritoPorId(idItem)}`;

    return this.ctx.http.delete<EliminarDemeritoResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroDemerito(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroDemerito', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar el demérito.'),
    );
  }
}
