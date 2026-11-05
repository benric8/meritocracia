import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import { EstudioAmag, RubroAmag } from '../../../../domain/models/rubro-amag.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarEstudioAmagResponse,
  GuardarEstudioAmagResponse,
  ObtenerEstudiosAmagResponse,
} from '../../../dto/remote/FichaAmagResponse.dto';
import {
  toGuardarEstudioAmagRequestDto,
  toRubroAmagDesdeDetalle,
} from '../../../mappers/ficha-amag.mapper';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Rubro D — Estudios en la AMAG. */
@Injectable({ providedIn: 'root' })
export class FichaAmagHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroAmag(fichaId: string): Observable<RubroAmag> {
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
      .get<ObtenerEstudiosAmagResponse>(`${this.ctx.baseUrl}${fichaEndpoints.AMAG}`, { params })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const lineas = toRubroAmagDesdeDetalle(respuesta.data);
          const puntajeOficial = this.ctx.fichasEnMemoria.get(id)?.rubroAmag?.puntajeTotal ?? 0;
          const rubro: RubroAmag = {
            items: lineas.items,
            puntajeTotal: puntajeOficial || lineas.puntajeTotal,
          };
          this.ctx.conRubro('rubroAmag', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el rubro de estudios AMAG.'),
      );
  }

  upsertEstudioAmag(fichaId: string, item: EstudioAmag): Observable<FichaValoracion> {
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
      rubroId = this.ctx.idRubro('D');
      body = toGuardarEstudioAmagRequestDto(fichaId, item, rubroId, !esActualizacion);
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.estudioAmagPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.AMAG}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarEstudioAmagResponse>(url, body)
      : this.ctx.http.post<GuardarEstudioAmagResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroAmag(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroAmag', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar el estudio AMAG.'
          : 'No se pudo guardar el estudio AMAG.',
      ),
    );
  }

  eliminarEstudioAmag(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de estudio AMAG no válido.',
          }),
      );
    }

    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('D');
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams().set('rubro_id', String(rubroId));
    const url = `${this.ctx.baseUrl}${fichaEndpoints.estudioAmagPorId(idItem)}`;

    return this.ctx.http.delete<EliminarEstudioAmagResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroAmag(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroAmag', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar el estudio AMAG.'),
    );
  }
}
