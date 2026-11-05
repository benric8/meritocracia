import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import {
  PublicacionJuridica,
  RubroPublicacionJuridica,
} from '../../../../domain/models/rubro-publicacion-juridica.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarPublicacionJuridicaResponse,
  GuardarPublicacionJuridicaResponse,
  ObtenerPublicacionesJuridicasResponse,
} from '../../../dto/remote/FichaPublicacionJuridicaResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarPublicacionJuridicaRequestDto,
  toRubroPublicacionJuridicaDesdeDetalle,
} from '../../../mappers/ficha-publicacion-juridica.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Rubro G — Publicaciones jurídicas. */
@Injectable({ providedIn: 'root' })
export class FichaPublicacionJuridicaHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroPublicacionJuridica(fichaId: string): Observable<RubroPublicacionJuridica> {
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
      .get<ObtenerPublicacionesJuridicasResponse>(
        `${this.ctx.baseUrl}${fichaEndpoints.PUBLICACIONES_JURIDICAS}`,
        { params },
      )
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const lineas = toRubroPublicacionJuridicaDesdeDetalle(respuesta.data);
          const puntajeOficial =
            this.ctx.fichasEnMemoria.get(id)?.rubroPublicacionJuridica?.puntajeTotal ?? 0;
          const rubro: RubroPublicacionJuridica = {
            items: lineas.items,
            puntajeTotal: puntajeOficial || lineas.puntajeTotal,
          };
          this.ctx.conRubro('rubroPublicacionJuridica', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el rubro de publicaciones jurídicas.'),
      );
  }

  upsertPublicacionJuridica(
    fichaId: string,
    item: PublicacionJuridica,
  ): Observable<FichaValoracion> {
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
      rubroId = this.ctx.idRubro('G');
      body = toGuardarPublicacionJuridicaRequestDto(fichaId, item, rubroId, !esActualizacion);
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.publicacionJuridicaPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.PUBLICACIONES_JURIDICAS}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarPublicacionJuridicaResponse>(url, body)
      : this.ctx.http.post<GuardarPublicacionJuridicaResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroPublicacionJuridica(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroPublicacionJuridica', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar la publicación jurídica.'
          : 'No se pudo guardar la publicación jurídica.',
      ),
    );
  }

  eliminarPublicacionJuridica(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de publicación no válido.',
          }),
      );
    }

    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('G');
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams().set('rubro_id', String(rubroId));
    const url = `${this.ctx.baseUrl}${fichaEndpoints.publicacionJuridicaPorId(idItem)}`;

    return this.ctx.http.delete<EliminarPublicacionJuridicaResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroPublicacionJuridica(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroPublicacionJuridica', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar la publicación jurídica.'),
    );
  }
}
