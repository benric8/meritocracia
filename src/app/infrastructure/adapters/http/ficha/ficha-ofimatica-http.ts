import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import { EstudioOfimatica, RubroOfimatica } from '../../../../domain/models/rubro-ofimatica.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarOfimaticaResponse,
  GuardarOfimaticaResponse,
  ObtenerOfimaticaResponse,
} from '../../../dto/remote/FichaOfimaticaResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarOfimaticaRequestDto,
  toRubroOfimaticaDesdeDetalle,
} from '../../../mappers/ficha-ofimatica.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Subrubro E6 — Ofimática. */
@Injectable({ providedIn: 'root' })
export class FichaOfimaticaHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroOfimatica(fichaId: string): Observable<RubroOfimatica> {
    return this.recargarListaOfimatica(fichaId);
  }

  upsertOfimatica(fichaId: string, item: EstudioOfimatica): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);

    let body;
    try {
      body = toGuardarOfimaticaRequestDto(fichaId, item, this.ctx.idRubro('E'), !esActualizacion);
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams().set('formato_respuesta', 'JSON');
    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.ofimaticaPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.OFIMATICA}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarOfimaticaResponse>(url, body, { params })
      : this.ctx.http.post<GuardarOfimaticaResponse>(url, body, { params });

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.recargarListaOfimatica(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroOfimatica', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar el estudio de ofimática.'
          : 'No se pudo guardar el estudio de ofimática.',
      ),
    );
  }

  eliminarOfimatica(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de estudio de ofimática no válido.',
          }),
      );
    }

    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('E');
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams()
      .set('rubro_id', String(rubroId))
      .set('formato_respuesta', 'JSON');
    const url = `${this.ctx.baseUrl}${fichaEndpoints.ofimaticaPorId(idItem)}`;

    return this.ctx.http.delete<EliminarOfimaticaResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.recargarListaOfimatica(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroOfimatica', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar el estudio de ofimática.'),
    );
  }

  private recargarListaOfimatica(fichaId: string): Observable<RubroOfimatica> {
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
      .set('registrador_id', String(registradorId))
      .set('formato_respuesta', 'JSON');

    return this.ctx.http
      .get<ObtenerOfimaticaResponse>(`${this.ctx.baseUrl}${fichaEndpoints.OFIMATICA}`, { params })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const rubro = toRubroOfimaticaDesdeDetalle(respuesta.data);
          this.ctx.conRubro('rubroOfimatica', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el subrubro E6.'),
      );
  }
}
