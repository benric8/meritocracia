import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import {
  CursoEspecializacion,
  RubroCursosEspecializacion,
} from '../../../../domain/models/rubro-cursos-especializacion.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarCursoEspecializacionResponse,
  GuardarCursoEspecializacionResponse,
  ObtenerCursosEspecializacionResponse,
} from '../../../dto/remote/FichaCursosEspecializacionResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarCursoEspecializacionRequestDto,
  toRubroCursosEspecializacionDesdeDetalle,
} from '../../../mappers/ficha-cursos-especializacion.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Subrubro E3 — Cursos de especialización. */
@Injectable({ providedIn: 'root' })
export class FichaCursosEspecializacionHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroCursosEspecializacion(fichaId: string): Observable<RubroCursosEspecializacion> {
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
      .get<ObtenerCursosEspecializacionResponse>(
        `${this.ctx.baseUrl}${fichaEndpoints.CURSOS_ESPECIALIZACION}`,
        { params },
      )
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const rubro = toRubroCursosEspecializacionDesdeDetalle(respuesta.data);
          this.ctx.conRubro('rubroCursosEspecializacion', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el subrubro E3.'),
      );
  }

  upsertCursoEspecializacion(
    fichaId: string,
    item: CursoEspecializacion,
  ): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const itemId = item.id?.trim() ?? '';
    const esActualizacion = esIdPersistidoApi(itemId);

    let body;
    try {
      body = toGuardarCursoEspecializacionRequestDto(
        fichaId,
        item,
        this.ctx.idRubro('E'),
        !esActualizacion,
      );
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.cursoEspecializacionPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.CURSOS_ESPECIALIZACION}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarCursoEspecializacionResponse>(url, body)
      : this.ctx.http.post<GuardarCursoEspecializacionResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroCursosEspecializacion(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroCursosEspecializacion', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion
          ? 'No se pudo actualizar el curso de especialización.'
          : 'No se pudo guardar el curso de especialización.',
      ),
    );
  }

  eliminarCursoEspecializacion(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de curso no válido.',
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
    const url = `${this.ctx.baseUrl}${fichaEndpoints.cursoEspecializacionPorId(idItem)}`;

    return this.ctx.http.delete<EliminarCursoEspecializacionResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroCursosEspecializacion(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroCursosEspecializacion', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar el curso de especialización.'),
    );
  }
}
