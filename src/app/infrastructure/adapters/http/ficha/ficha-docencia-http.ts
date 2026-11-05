import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import {
  DocenciaUniversitaria,
  RubroDocencia,
} from '../../../../domain/models/rubro-docencia.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarDocenciaResponse,
  GuardarDocenciaResponse,
  ObtenerDocenciasResponse,
} from '../../../dto/remote/FichaDocenciaResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarDocenciaRequestDto,
  toRubroDocenciaDesdeDetalle,
} from '../../../mappers/ficha-docencia.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Rubro I — Docencia universitaria. */
@Injectable({ providedIn: 'root' })
export class FichaDocenciaHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroDocencia(fichaId: string): Observable<RubroDocencia> {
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
      .get<ObtenerDocenciasResponse>(`${this.ctx.baseUrl}${fichaEndpoints.DOCENCIA}`, { params })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const rubro = toRubroDocenciaDesdeDetalle(respuesta.data);
          this.ctx.conRubro('rubroDocencia', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el rubro de docencia.'),
      );
  }

  upsertDocencia(fichaId: string, item: DocenciaUniversitaria): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);

    let body;
    try {
      body = toGuardarDocenciaRequestDto(fichaId, item, this.ctx.idRubro('I'), !esActualizacion);
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.docenciaPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.DOCENCIA}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarDocenciaResponse>(url, body)
      : this.ctx.http.post<GuardarDocenciaResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroDocencia(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroDocencia', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion ? 'No se pudo actualizar la docencia.' : 'No se pudo guardar la docencia.',
      ),
    );
  }

  eliminarDocencia(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de docencia no válido.',
          }),
      );
    }

    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('I');
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams().set('rubro_id', String(rubroId));
    const url = `${this.ctx.baseUrl}${fichaEndpoints.docenciaPorId(idItem)}`;

    return this.ctx.http.delete<EliminarDocenciaResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroDocencia(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroDocencia', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar la docencia.'),
    );
  }
}
