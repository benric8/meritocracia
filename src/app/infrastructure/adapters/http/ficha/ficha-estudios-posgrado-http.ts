import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import {
  EstudioPosgrado,
  RubroEstudiosPosgrado,
} from '../../../../domain/models/rubro-estudios-posgrado.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarEstudioPosgradoResponse,
  GuardarEstudioPosgradoResponse,
  ObtenerEstudiosPosgradoResponse,
} from '../../../dto/remote/FichaEstudiosPosgradoResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarEstudioPosgradoRequestDto,
  toRubroEstudiosPosgradoDesdeDetalle,
} from '../../../mappers/ficha-estudios-posgrado.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Subrubro E1 — Estudios de posgrado. */
@Injectable({ providedIn: 'root' })
export class FichaEstudiosPosgradoHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroEstudiosPosgrado(fichaId: string): Observable<RubroEstudiosPosgrado> {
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
      .get<ObtenerEstudiosPosgradoResponse>(
        `${this.ctx.baseUrl}${fichaEndpoints.ESTUDIOS_POSGRADO}`,
        { params },
      )
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const rubro = toRubroEstudiosPosgradoDesdeDetalle(respuesta.data);
          this.ctx.conRubro('rubroEstudiosPosgrado', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el subrubro E1.'),
      );
  }

  upsertEstudioPosgrado(fichaId: string, item: EstudioPosgrado): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);

    let body;
    try {
      body = toGuardarEstudioPosgradoRequestDto(
        fichaId,
        item,
        this.ctx.idRubro('E'),
        !esActualizacion,
      );
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.estudioPosgradoPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.ESTUDIOS_POSGRADO}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarEstudioPosgradoResponse>(url, body)
      : this.ctx.http.post<GuardarEstudioPosgradoResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroEstudiosPosgrado(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroEstudiosPosgrado', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar el semestre de posgrado.'
          : 'No se pudo guardar el semestre de posgrado.',
      ),
    );
  }

  eliminarEstudioPosgrado(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de estudio de posgrado no válido.',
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
    const url = `${this.ctx.baseUrl}${fichaEndpoints.estudioPosgradoPorId(idItem)}`;

    return this.ctx.http.delete<EliminarEstudioPosgradoResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroEstudiosPosgrado(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroEstudiosPosgrado', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar el semestre de posgrado.'),
    );
  }
}
