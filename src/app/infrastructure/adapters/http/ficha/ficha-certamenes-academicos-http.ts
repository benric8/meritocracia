import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import {
  CertamenAcademico,
  RubroCertamenesAcademicos,
} from '../../../../domain/models/rubro-certamenes-academicos.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarCertamenAcademicoResponse,
  GuardarCertamenAcademicoResponse,
  ObtenerCertamenesAcademicosResponse,
} from '../../../dto/remote/FichaCertamenesAcademicosResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarCertamenAcademicoRequestDto,
  toRubroCertamenesAcademicosDesdeDetalle,
} from '../../../mappers/ficha-certamenes-academicos.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Subrubro E4 — Certámenes académicos. */
@Injectable({ providedIn: 'root' })
export class FichaCertamenesAcademicosHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroCertamenesAcademicos(fichaId: string): Observable<RubroCertamenesAcademicos> {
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
      .get<ObtenerCertamenesAcademicosResponse>(
        `${this.ctx.baseUrl}${fichaEndpoints.CERTAMENES_ACADEMICOS}`,
        { params },
      )
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const rubro = toRubroCertamenesAcademicosDesdeDetalle(respuesta.data);
          this.ctx.conRubro('rubroCertamenesAcademicos', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el subrubro E4.'),
      );
  }

  upsertCertamenAcademico(fichaId: string, item: CertamenAcademico): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);

    let body;
    try {
      body = toGuardarCertamenAcademicoRequestDto(
        fichaId,
        item,
        this.ctx.idRubro('E'),
        !esActualizacion,
      );
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.certamenAcademicoPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.CERTAMENES_ACADEMICOS}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarCertamenAcademicoResponse>(url, body)
      : this.ctx.http.post<GuardarCertamenAcademicoResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroCertamenesAcademicos(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroCertamenesAcademicos', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar el certamen académico.'
          : 'No se pudo guardar el certamen académico.',
      ),
    );
  }

  eliminarCertamenAcademico(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de certamen no válido.',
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
    const url = `${this.ctx.baseUrl}${fichaEndpoints.certamenAcademicoPorId(idItem)}`;

    return this.ctx.http.delete<EliminarCertamenAcademicoResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroCertamenesAcademicos(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroCertamenesAcademicos', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar el certamen académico.'),
    );
  }
}
