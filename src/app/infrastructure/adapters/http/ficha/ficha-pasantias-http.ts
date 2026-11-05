import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import { Pasantia, RubroPasantias } from '../../../../domain/models/rubro-pasantias.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarPasantiaResponse,
  GuardarPasantiaResponse,
  ObtenerPasantiasResponse,
} from '../../../dto/remote/FichaPasantiasResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarPasantiaRequestDto,
  toRubroPasantiasDesdeDetalle,
} from '../../../mappers/ficha-pasantias.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Subrubro E2 — Pasantías. */
@Injectable({ providedIn: 'root' })
export class FichaPasantiasHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroPasantias(fichaId: string): Observable<RubroPasantias> {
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
      .get<ObtenerPasantiasResponse>(`${this.ctx.baseUrl}${fichaEndpoints.PASANTIAS}`, { params })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const rubro = toRubroPasantiasDesdeDetalle(respuesta.data);
          this.ctx.conRubro('rubroPasantias', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el subrubro E2.'),
      );
  }

  upsertPasantia(fichaId: string, item: Pasantia): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);

    let body;
    try {
      body = toGuardarPasantiaRequestDto(fichaId, item, this.ctx.idRubro('E'), !esActualizacion);
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.pasantiaPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.PASANTIAS}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarPasantiaResponse>(url, body)
      : this.ctx.http.post<GuardarPasantiaResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroPasantias(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroPasantias', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion ? 'No se pudo actualizar la pasantía.' : 'No se pudo guardar la pasantía.',
      ),
    );
  }

  eliminarPasantia(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de pasantía no válido.',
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
    const url = `${this.ctx.baseUrl}${fichaEndpoints.pasantiaPorId(idItem)}`;

    return this.ctx.http.delete<EliminarPasantiaResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroPasantias(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroPasantias', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar la pasantía.'),
    );
  }
}
