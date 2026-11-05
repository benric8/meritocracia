import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, throwError } from 'rxjs';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import {
  ActualizarDatosPersonalesFicha,
  CrearBorradorFicha,
  crearRubroAmagVacio,
  crearRubroAntiguedadVacio,
  crearRubroAsistenciasEventosVacio,
  crearRubroCertamenesAcademicosVacio,
  crearRubroCursosEspecializacionVacio,
  crearRubroDemeritoVacio,
  crearRubroDistincionVacio,
  crearRubroDocenciaVacio,
  crearRubroEstudiosPosgradoVacio,
  crearRubroGradosTitulosVacio,
  crearRubroIdiomaVacio,
  crearRubroOfimaticaVacio,
  crearRubroPasantiasVacio,
  crearRubroPublicacionJuridicaVacio,
  FichaValoracion,
  PuntajesFicha,
  ResultadoResolverFicha,
} from '../../../../domain/models/ficha-valoracion.model';
import { puntajeSubrubroAsistenciasEventos } from '../../../../domain/models/rubro-asistencias-eventos.model';
import { puntajeSubrubroCertamenesAcademicos } from '../../../../domain/models/rubro-certamenes-academicos.model';
import { puntajeSubrubroCursosEspecializacion } from '../../../../domain/models/rubro-cursos-especializacion.model';
import { puntajeSubrubroEstudiosPosgrado } from '../../../../domain/models/rubro-estudios-posgrado.model';
import { puntajeSubrubroOfimatica } from '../../../../domain/models/rubro-ofimatica.model';
import { puntajeSubrubroPasantias } from '../../../../domain/models/rubro-pasantias.model';
import { assertRespuestaExitosa } from '../../../api/api-response.util';
import { fichaEndpoints } from '../../../api/ficha-api.constants';
import { mapearAErrorNegocioApi } from '../../../api/mapear-error-negocio.operator';
import { BaseResponse } from '../../../dto/remote/BaseResponse,dto';
import { ObtenerPuntajesFichaResponse } from '../../../dto/remote/FichaPuntajesResponse.dto';
import {
  ActualizarFichaResponse,
  CrearFichaResponse,
  FlujoFichaDto,
  FlujoFichaResponse,
  ObtenerFichaResponse,
} from '../../../dto/remote/FichaResponse.dto';
import {
  aplicarPuntajesEnFicha,
  puntajeSubtotalPorCodigo,
  toActualizarFichaRequestDto,
  toCrearFichaRequestDto,
  toFichaValoracionDesdeActualizacion,
  toFichaValoracionDesdeCreacion,
  toFichaValoracionDesdeDetalle,
  toPuntajesFicha,
  toResultadoResolverFicha,
} from '../../../mappers/ficha.mapper';

import { FichaHttpContexto } from './ficha-http.contexto';

function esRespuestaEnvuelta(
  respuesta: FlujoFichaResponse | FlujoFichaDto,
): respuesta is FlujoFichaResponse {
  return respuesta != null && typeof respuesta === 'object' && 'codigo' in respuesta;
}

/** Cabecera de la ficha: flujo del ciclo, crear, actualizar, obtener y puntajes. */
@Injectable({ providedIn: 'root' })
export class FichaCabeceraHttp {
  private readonly ctx = inject(FichaHttpContexto);

  resolverDelCiclo(dni: string, fechaValoracionId: string): Observable<ResultadoResolverFicha> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    let registradorId: number;
    try {
      registradorId = this.ctx.obtenerRegistradorId();
    } catch (error) {
      return throwError(() => error);
    }

    const params = new HttpParams()
      .set('dni', dni.trim())
      .set('fecha_valoracion_id', fechaValoracionId.trim())
      .set('registrador_id', String(registradorId));

    return this.ctx.http
      .get<FlujoFichaResponse | FlujoFichaDto>(`${this.ctx.baseUrl}${fichaEndpoints.FLUJO}`, {
        params,
      })
      .pipe(
        map((respuesta) => toResultadoResolverFicha(this.extraerFlujoDto(respuesta))),
        mapearAErrorNegocioApi('No se pudo resolver el flujo de la ficha.'),
      );
  }

  crearBorrador(peticion: CrearBorradorFicha): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    let registradorId: number;
    let body;
    try {
      registradorId = this.ctx.obtenerRegistradorId();
      body = toCrearFichaRequestDto(peticion, registradorId);
    } catch (error) {
      return throwError(() => error);
    }

    return this.ctx.http
      .post<CrearFichaResponse>(`${this.ctx.baseUrl}${fichaEndpoints.CREAR}`, body)
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          if (!respuesta.data) {
            throw new ErrorNegocioApi({
              mensaje: 'El servidor no devolvió la ficha creada.',
            });
          }
          const ficha = toFichaValoracionDesdeCreacion(respuesta.data, peticion);
          return this.ctx.guardarEnMemoria(ficha);
        }),
        mapearAErrorNegocioApi('No se pudo crear la ficha.'),
      );
  }

  actualizarDatosPersonales(
    fichaId: string,
    peticion: ActualizarDatosPersonalesFicha,
  ): Observable<FichaValoracion> {
    try {
      this.ctx.asegurarTokenOpciones();
    } catch (error) {
      return throwError(() => error);
    }

    const id = fichaId.trim();
    const actual = this.ctx.asegurarFichaEnMemoria(id);

    let body;
    try {
      body = toActualizarFichaRequestDto(
        peticion,
        this.ctx.obtenerRegistradorId(),
        actual.datosPersonales.foto,
      );
    } catch (error) {
      return throwError(() => error);
    }

    return this.ctx.http
      .put<ActualizarFichaResponse>(`${this.ctx.baseUrl}${fichaEndpoints.porId(id)}`, body)
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          if (!respuesta.data) {
            throw new ErrorNegocioApi({
              mensaje: 'El servidor no devolvió la ficha actualizada.',
            });
          }
          const base = this.ctx.fichasEnMemoria.get(id) ?? actual;
          return this.ctx.guardarEnMemoria(
            toFichaValoracionDesdeActualizacion(base, respuesta.data, peticion),
          );
        }),
        mapearAErrorNegocioApi('No se pudo actualizar la ficha.'),
      );
  }

  obtenerPorId(fichaId: string): Observable<FichaValoracion> {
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

    const params = new HttpParams().set('registrador_id', String(registradorId));

    return this.ctx.http
      .get<ObtenerFichaResponse>(`${this.ctx.baseUrl}${fichaEndpoints.porId(id)}`, { params })
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          if (!respuesta.data) {
            throw new ErrorNegocioApi({
              mensaje: 'El servidor no devolvió la ficha.',
            });
          }
          const ficha = toFichaValoracionDesdeDetalle(respuesta.data);
          const fusionada = this.fusionarConMemoria(ficha);
          return this.aplicarSubtotalesCabecera(
            this.aplicarSubtotalDistincion(
              this.aplicarSubtotalOfimatica(
                this.aplicarSubtotalAsistenciasEventos(
                  this.aplicarSubtotalCertamenesAcademicos(
                    this.aplicarSubtotalCursosEspecializacion(
                      this.aplicarSubtotalPasantias(
                        this.aplicarSubtotalEstudiosPosgrado(
                          this.aplicarSubtotalDemerito(
                            this.aplicarSubtotalDocencia(fusionada, respuesta.data.rubros),
                            respuesta.data.rubros,
                          ),
                          respuesta.data.rubros,
                        ),
                        respuesta.data.rubros,
                      ),
                      respuesta.data.rubros,
                    ),
                    respuesta.data.rubros,
                  ),
                  respuesta.data.rubros,
                ),
                respuesta.data.rubros,
              ),
              respuesta.data.rubros,
            ),
            respuesta.data.rubros,
          );
        }),
        mapearAErrorNegocioApi('No se pudo obtener la ficha.'),
      );
  }

  obtenerPuntajes(fichaId: string): Observable<PuntajesFicha> {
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

    return this.ctx.http
      .get<ObtenerPuntajesFichaResponse>(`${this.ctx.baseUrl}${fichaEndpoints.puntajes(id)}`)
      .pipe(
        map((respuesta) => {
          assertRespuestaExitosa(respuesta);
          if (!respuesta.data) {
            throw new ErrorNegocioApi({
              mensaje: 'El servidor no devolvió los puntajes de la ficha.',
            });
          }
          const puntajes = toPuntajesFicha(respuesta.data);
          const actual = this.ctx.fichasEnMemoria.get(puntajes.idFicha);
          if (actual) {
            this.ctx.guardarEnMemoria(aplicarPuntajesEnFicha(actual, puntajes));
          }
          return puntajes;
        }),
        mapearAErrorNegocioApi('No se pudieron obtener los puntajes de la ficha.'),
      );
  }

  private extraerFlujoDto(respuesta: FlujoFichaResponse | FlujoFichaDto): FlujoFichaDto {
    if (esRespuestaEnvuelta(respuesta)) {
      assertRespuestaExitosa(respuesta as BaseResponse);
      if (!respuesta.data) {
        throw new ErrorNegocioApi({
          mensaje: 'El servidor no devolvió el flujo de la ficha.',
        });
      }
      return respuesta.data;
    }

    if (!respuesta?.flujo) {
      throw new ErrorNegocioApi({
        mensaje: 'El servidor no devolvió el flujo de la ficha.',
      });
    }

    return respuesta;
  }

  /**
   * El GET de ficha no trae el detalle del rubro B; si en la sesión ya se guardó
   * titularidad/ítems, se conserva ese estado local sobre la cabecera fresca del API.
   */
  private fusionarConMemoria(fichaApi: FichaValoracion): FichaValoracion {
    const previa = this.ctx.fichasEnMemoria.get(fichaApi.id);
    const rubroPrevio = previa?.rubroAntiguedad;
    const rubroGradosPrevio = previa?.rubroGradosTitulos;
    const rubroAmagPrevio = previa?.rubroAmag;
    const rubroIdiomaPrevio = previa?.rubroIdioma;
    const rubroPublicacionPrevio = previa?.rubroPublicacionJuridica;
    const rubroDistincionPrevio = previa?.rubroDistincion;
    const rubroDocenciaPrevio = previa?.rubroDocencia;
    const rubroDemeritoPrevio = previa?.rubroDemerito;
    const rubroEstudiosPosgradoPrevio = previa?.rubroEstudiosPosgrado;
    const rubroPasantiasPrevio = previa?.rubroPasantias;
    const rubroCursosPrevio = previa?.rubroCursosEspecializacion;
    const rubroCertamenesPrevio = previa?.rubroCertamenesAcademicos;
    const rubroAsistenciasPrevio = previa?.rubroAsistenciasEventos;
    const rubroOfimaticaPrevio = previa?.rubroOfimatica;
    if (
      rubroPrevio?.id ||
      (rubroGradosPrevio?.items.length ?? 0) > 0 ||
      (rubroAmagPrevio?.items.length ?? 0) > 0 ||
      (rubroIdiomaPrevio?.items.length ?? 0) > 0 ||
      (rubroPublicacionPrevio?.items.length ?? 0) > 0 ||
      (rubroDistincionPrevio?.items.length ?? 0) > 0 ||
      (rubroDocenciaPrevio?.items.length ?? 0) > 0 ||
      (rubroDemeritoPrevio?.items.length ?? 0) > 0 ||
      (rubroEstudiosPosgradoPrevio?.items.length ?? 0) > 0 ||
      (rubroPasantiasPrevio?.items.length ?? 0) > 0 ||
      (rubroCursosPrevio?.items.length ?? 0) > 0 ||
      (rubroCertamenesPrevio?.items.length ?? 0) > 0 ||
      (rubroAsistenciasPrevio?.items.length ?? 0) > 0 ||
      (rubroOfimaticaPrevio?.items.length ?? 0) > 0
    ) {
      return this.ctx.guardarEnMemoria({
        ...fichaApi,
        rubroAntiguedad: rubroPrevio?.id ? rubroPrevio : fichaApi.rubroAntiguedad,
        rubroGradosTitulos: rubroGradosPrevio ?? fichaApi.rubroGradosTitulos,
        rubroAmag: rubroAmagPrevio ?? fichaApi.rubroAmag,
        rubroIdioma: rubroIdiomaPrevio ?? fichaApi.rubroIdioma,
        rubroPublicacionJuridica: rubroPublicacionPrevio ?? fichaApi.rubroPublicacionJuridica,
        rubroDistincion: rubroDistincionPrevio ?? fichaApi.rubroDistincion,
        rubroDocencia:
          rubroDocenciaPrevio && rubroDocenciaPrevio.items.length > 0
            ? rubroDocenciaPrevio
            : fichaApi.rubroDocencia,
        rubroDemerito:
          rubroDemeritoPrevio && rubroDemeritoPrevio.items.length > 0
            ? rubroDemeritoPrevio
            : fichaApi.rubroDemerito,
        rubroEstudiosPosgrado:
          rubroEstudiosPosgradoPrevio && rubroEstudiosPosgradoPrevio.items.length > 0
            ? rubroEstudiosPosgradoPrevio
            : fichaApi.rubroEstudiosPosgrado,
        rubroPasantias:
          rubroPasantiasPrevio && rubroPasantiasPrevio.items.length > 0
            ? rubroPasantiasPrevio
            : fichaApi.rubroPasantias,
        rubroCursosEspecializacion:
          rubroCursosPrevio && rubroCursosPrevio.items.length > 0
            ? rubroCursosPrevio
            : fichaApi.rubroCursosEspecializacion,
        rubroCertamenesAcademicos:
          rubroCertamenesPrevio && rubroCertamenesPrevio.items.length > 0
            ? rubroCertamenesPrevio
            : fichaApi.rubroCertamenesAcademicos,
        rubroAsistenciasEventos:
          rubroAsistenciasPrevio && rubroAsistenciasPrevio.items.length > 0
            ? rubroAsistenciasPrevio
            : fichaApi.rubroAsistenciasEventos,
        rubroOfimatica:
          rubroOfimaticaPrevio && rubroOfimaticaPrevio.items.length > 0
            ? rubroOfimaticaPrevio
            : fichaApi.rubroOfimatica,
      });
    }

    return this.ctx.guardarEnMemoria(fichaApi);
  }

  /**
   * El GET de ficha ya trae los subtotales de B, C, D, F y G. Se aplican
   * después de fusionar con memoria para que el encabezado los muestre sin abrir el panel.
   */
  private aplicarSubtotalesCabecera(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const subtotal = (codigo: string): number | null => puntajeSubtotalPorCodigo(rubros, codigo);
    let actual = ficha;

    const puntajeB = subtotal('B');
    if (puntajeB != null) {
      const rubro = actual.rubroAntiguedad ?? crearRubroAntiguedadVacio();
      actual = {
        ...actual,
        rubroAntiguedad: {
          ...rubro,
          titularidad: { ...rubro.titularidad, puntaje: puntajeB },
        },
      };
    }

    const conSubtotal = <T extends { puntajeTotal: number }>(
      rubro: T | null,
      vacio: T,
      codigo: string,
    ): T | null => {
      const puntaje = subtotal(codigo);
      if (puntaje == null) {
        return rubro;
      }
      return { ...(rubro ?? vacio), puntajeTotal: puntaje };
    };

    return this.ctx.guardarEnMemoria({
      ...actual,
      rubroGradosTitulos: conSubtotal(
        actual.rubroGradosTitulos,
        crearRubroGradosTitulosVacio(),
        'C',
      ),
      rubroAmag: conSubtotal(actual.rubroAmag, crearRubroAmagVacio(), 'D'),
      rubroIdioma: conSubtotal(actual.rubroIdioma, crearRubroIdiomaVacio(), 'F'),
      rubroPublicacionJuridica: conSubtotal(
        actual.rubroPublicacionJuridica,
        crearRubroPublicacionJuridicaVacio(),
        'G',
      ),
    });
  }

  /**
   * El GET de ficha ya trae el subtotal del rubro H. Se aplica después de
   * fusionar con memoria para que el encabezado lo muestre sin abrir el panel.
   */
  private aplicarSubtotalDistincion(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const puntaje = puntajeSubtotalPorCodigo(rubros, 'H');
    if (puntaje == null) {
      return ficha;
    }

    const rubro = ficha.rubroDistincion ?? crearRubroDistincionVacio();
    return this.ctx.guardarEnMemoria({
      ...ficha,
      rubroDistincion: {
        ...rubro,
        puntajeTotal: puntaje,
      },
    });
  }

  private aplicarSubtotalDocencia(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const puntaje = puntajeSubtotalPorCodigo(rubros, 'I');
    if (puntaje == null) {
      return ficha;
    }

    const rubro = ficha.rubroDocencia ?? crearRubroDocenciaVacio();
    return this.ctx.guardarEnMemoria({
      ...ficha,
      rubroDocencia: {
        ...rubro,
        puntajeTotal: puntaje,
      },
    });
  }

  private aplicarSubtotalDemerito(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const puntaje = puntajeSubtotalPorCodigo(rubros, 'J');
    if (puntaje == null) {
      return ficha;
    }

    const rubro = ficha.rubroDemerito ?? crearRubroDemeritoVacio();
    return this.ctx.guardarEnMemoria({
      ...ficha,
      rubroDemerito: {
        ...rubro,
        puntajeTotal: puntaje,
      },
    });
  }

  private aplicarSubtotalEstudiosPosgrado(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const rubro = ficha.rubroEstudiosPosgrado ?? crearRubroEstudiosPosgradoVacio();
    const oficial = puntajeSubtotalPorCodigo(rubros, 'E1');
    return this.ctx.guardarEnMemoria({
      ...ficha,
      rubroEstudiosPosgrado: {
        ...rubro,
        puntajeTotal: oficial ?? puntajeSubrubroEstudiosPosgrado(rubro.items),
      },
    });
  }

  private aplicarSubtotalPasantias(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const rubro = ficha.rubroPasantias ?? crearRubroPasantiasVacio();
    const oficial = puntajeSubtotalPorCodigo(rubros, 'E2');
    return this.ctx.guardarEnMemoria({
      ...ficha,
      rubroPasantias: {
        ...rubro,
        puntajeTotal: oficial ?? puntajeSubrubroPasantias(rubro.items),
      },
    });
  }

  private aplicarSubtotalCursosEspecializacion(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const rubro = ficha.rubroCursosEspecializacion ?? crearRubroCursosEspecializacionVacio();
    const oficial = puntajeSubtotalPorCodigo(rubros, 'E3');
    return this.ctx.guardarEnMemoria({
      ...ficha,
      rubroCursosEspecializacion: {
        ...rubro,
        puntajeTotal: oficial ?? puntajeSubrubroCursosEspecializacion(rubro.items),
      },
    });
  }

  private aplicarSubtotalCertamenesAcademicos(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const rubro = ficha.rubroCertamenesAcademicos ?? crearRubroCertamenesAcademicosVacio();
    const oficial = puntajeSubtotalPorCodigo(rubros, 'E4');
    return this.ctx.guardarEnMemoria({
      ...ficha,
      rubroCertamenesAcademicos: {
        ...rubro,
        puntajeTotal: oficial ?? puntajeSubrubroCertamenesAcademicos(rubro.items),
      },
    });
  }

  private aplicarSubtotalAsistenciasEventos(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const rubro = ficha.rubroAsistenciasEventos ?? crearRubroAsistenciasEventosVacio();
    const oficial = puntajeSubtotalPorCodigo(rubros, 'E5');
    return this.ctx.guardarEnMemoria({
      ...ficha,
      rubroAsistenciasEventos: {
        ...rubro,
        puntajeTotal: oficial ?? puntajeSubrubroAsistenciasEventos(rubro.items),
      },
    });
  }

  private aplicarSubtotalOfimatica(
    ficha: FichaValoracion,
    rubros: ObtenerFichaResponse['data']['rubros'],
  ): FichaValoracion {
    const rubro = ficha.rubroOfimatica ?? crearRubroOfimaticaVacio();
    const oficial = puntajeSubtotalPorCodigo(rubros, 'E6');
    return this.ctx.guardarEnMemoria({
      ...ficha,
      rubroOfimatica: {
        ...rubro,
        puntajeTotal: oficial ?? puntajeSubrubroOfimatica(rubro.items),
      },
    });
  }
}
