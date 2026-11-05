import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import { FichaValoracion } from '../../../../domain/models/ficha-valoracion.model';
import {
  GradoTitulo,
  RubroGradosTitulos,
} from '../../../../domain/models/rubro-grados-titulos.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import {
  EliminarGradoTituloResponse,
  GuardarGradoTituloResponse,
  ObtenerGradosTitulosResponse,
} from '../../../dto/remote/FichaGradosTitulosResponse.dto';
import { esIdPersistidoApi } from '../../../mappers/ficha-antiguedad.mapper';
import {
  toGuardarGradoTituloRequestDto,
  toRubroGradosTitulosDesdeDetalle,
} from '../../../mappers/ficha-grados-titulos.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

/** Rubro C — Grados y títulos. */
@Injectable({ providedIn: 'root' })
export class FichaGradosTitulosHttp {
  private readonly ctx = inject(FichaHttpContexto);

  obtenerRubroGradosTitulos(fichaId: string): Observable<RubroGradosTitulos> {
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
      .set('registrador_id', String(registradorId));

    return this.ctx.http
      .get<ObtenerGradosTitulosResponse>(`${this.ctx.baseUrl}${fichaEndpoints.GRADOS_TITULOS}`, {
        params,
      })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          const lineas = toRubroGradosTitulosDesdeDetalle(respuesta.data);
          const puntajeOficial =
            this.ctx.fichasEnMemoria.get(id)?.rubroGradosTitulos?.puntajeTotal ?? 0;
          const rubro: RubroGradosTitulos = {
            items: lineas.items,
            puntajeTotal: puntajeOficial || lineas.puntajeTotal,
          };
          this.ctx.conRubro('rubroGradosTitulos', id, rubro);
          return rubro;
        }),
        mapearAErrorNegocioApi('No se pudo obtener el rubro de grados y títulos.'),
      );
  }

  upsertGradoTitulo(fichaId: string, item: GradoTitulo): Observable<FichaValoracion> {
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
      rubroId = this.ctx.idRubro('C');
      body = toGuardarGradoTituloRequestDto(
        fichaId,
        {
          gradoAcademicoId: item.gradoAcademicoId,
          universidadId: item.universidadId,
          paisId: item.paisId,
          fechaObtencion: item.fechaObtencion,
          especialidad: item.especialidad,
          mencion: item.mencion,
          observacion: item.observacion,
        },
        rubroId,
        !esActualizacion,
      );
    } catch (error) {
      return throwError(() => error);
    }

    const url = esActualizacion
      ? `${this.ctx.baseUrl}${fichaEndpoints.gradoTituloPorId(itemId)}`
      : `${this.ctx.baseUrl}${fichaEndpoints.GRADOS_TITULOS}`;

    const request$ = esActualizacion
      ? this.ctx.http.put<GuardarGradoTituloResponse>(url, body)
      : this.ctx.http.post<GuardarGradoTituloResponse>(url, body);

    return request$.pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroGradosTitulos(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroGradosTitulos', fichaId, rubro)),
      mapearAErrorNegocioApi(
        esActualizacion ? 'No se pudo actualizar el grado.' : 'No se pudo guardar el grado.',
      ),
    );
  }

  eliminarGradoTitulo(fichaId: string, itemId: string): Observable<FichaValoracion> {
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
            mensaje: 'Identificador de grado no válido.',
          }),
      );
    }

    let rubroId: number;
    try {
      rubroId = this.ctx.idRubro('C');
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams().set('rubro_id', String(rubroId));
    const url = `${this.ctx.baseUrl}${fichaEndpoints.gradoTituloPorId(idItem)}`;

    return this.ctx.http.delete<EliminarGradoTituloResponse>(url, { params }).pipe(
      switchMap((respuesta) => {
        assertRespuestaExitosa(respuesta);
        return this.obtenerRubroGradosTitulos(fichaId);
      }),
      map((rubro) => this.ctx.conRubro('rubroGradosTitulos', fichaId, rubro)),
      mapearAErrorNegocioApi('No se pudo eliminar el grado.'),
    );
  }
}
