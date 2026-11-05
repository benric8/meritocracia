import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import { EstudioIdioma, RubroIdioma } from '../../../../domain/models/rubro-idioma.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarEstudioIdiomaResponse,
  GuardarEstudioIdiomaResponse,
  ObtenerEstudiosIdiomaResponse,
} from '../../../dto/remote/FichaIdiomaResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarEstudioIdiomaRequestDto,
  toRubroIdiomaDesdeDetalle,
} from '../../../mappers/ficha-idioma.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Rubro F — Idiomas. */
@Injectable({ providedIn: 'root' })
export class FichaIdiomaHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroIdioma(fichaId: string): Observable<RubroIdioma> {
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
      .get<ObtenerEstudiosIdiomaResponse>(`${this.ctx.baseUrl}${fichaEndpoints.ESTUDIOS_IDIOMA}`, {
        params,
      })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const lineas = toRubroIdiomaDesdeDetalle(respuesta.data);
          const puntajeOficial = this.ctx.fichasEnMemoria.get(id)?.rubroIdioma?.puntajeTotal ?? 0;
          const rubro: RubroIdioma = {
            items: lineas.items,
            puntajeTotal: puntajeOficial || lineas.puntajeTotal,
          };
          this.ctx.conRubro('rubroIdioma', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el rubro de estudios de idioma.'),
      );
  }

  upsertEstudioIdioma(fichaId: string, item: EstudioIdioma): Observable<FichaValoracion> {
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
      rubroId = this.ctx.idRubro('F');
      body = toGuardarEstudioIdiomaRequestDto(fichaId, item, rubroId, !esActualizacion);
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.estudioIdiomaPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.ESTUDIOS_IDIOMA}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarEstudioIdiomaResponse>(url, body)
      : this.ctx.http.post<GuardarEstudioIdiomaResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroIdioma(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroIdioma', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar el estudio de idioma.'
          : 'No se pudo guardar el estudio de idioma.',
      ),
    );
  }

  eliminarEstudioIdioma(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de estudio de idioma no válido.',
          }),
      );
    }

    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('F');
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams().set('rubro_id', String(rubroId));
    const url = `${this.ctx.baseUrl}${fichaEndpoints.estudioIdiomaPorId(idItem)}`;

    return this.ctx.http.delete<EliminarEstudioIdiomaResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroIdioma(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroIdioma', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar el estudio de idioma.'),
    );
  }
}
