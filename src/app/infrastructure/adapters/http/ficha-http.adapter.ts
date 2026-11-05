import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ActualizarDatosPersonalesFicha,
  CrearBorradorFicha,
  FichaValoracion,
  PuntajesFicha,
  ResultadoResolverFicha,
} from '../../../domain/models/ficha-valoracion.model';
import { EstudioAmag, RubroAmag } from '../../../domain/models/rubro-amag.model';
import {
  Colegiatura,
  PeriodoNivelAnterior,
  Provisionalidad,
  RubroAntiguedad,
  TitularidadActual,
} from '../../../domain/models/rubro-antiguedad.model';
import {
  AsistenciaEventoAcademico,
  RubroAsistenciasEventos,
} from '../../../domain/models/rubro-asistencias-eventos.model';
import {
  CertamenAcademico,
  RubroCertamenesAcademicos,
} from '../../../domain/models/rubro-certamenes-academicos.model';
import {
  CursoEspecializacion,
  RubroCursosEspecializacion,
} from '../../../domain/models/rubro-cursos-especializacion.model';
import { Demerito, RubroDemerito } from '../../../domain/models/rubro-demerito.model';
import { Distincion, RubroDistincion } from '../../../domain/models/rubro-distincion.model';
import { DocenciaUniversitaria, RubroDocencia } from '../../../domain/models/rubro-docencia.model';
import {
  EstudioPosgrado,
  RubroEstudiosPosgrado,
} from '../../../domain/models/rubro-estudios-posgrado.model';
import { GradoTitulo, RubroGradosTitulos } from '../../../domain/models/rubro-grados-titulos.model';
import { EstudioIdioma, RubroIdioma } from '../../../domain/models/rubro-idioma.model';
import { EstudioOfimatica, RubroOfimatica } from '../../../domain/models/rubro-ofimatica.model';
import { Pasantia, RubroPasantias } from '../../../domain/models/rubro-pasantias.model';
import {
  PublicacionJuridica,
  RubroPublicacionJuridica,
} from '../../../domain/models/rubro-publicacion-juridica.model';
import { FichaPort } from '../../../domain/ports/ficha.port';

import { FichaAmagHttp } from './ficha/ficha-amag-http';
import { FichaAntiguedadHttp } from './ficha/ficha-antiguedad-http';
import { FichaAsistenciasEventosHttp } from './ficha/ficha-asistencias-eventos-http';
import { FichaCabeceraHttp } from './ficha/ficha-cabecera-http';
import { FichaCertamenesAcademicosHttp } from './ficha/ficha-certamenes-academicos-http';
import { FichaCursosEspecializacionHttp } from './ficha/ficha-cursos-especializacion-http';
import { FichaDemeritoHttp } from './ficha/ficha-demerito-http';
import { FichaDistincionHttp } from './ficha/ficha-distincion-http';
import { FichaDocenciaHttp } from './ficha/ficha-docencia-http';
import { FichaEstudiosPosgradoHttp } from './ficha/ficha-estudios-posgrado-http';
import { FichaGradosTitulosHttp } from './ficha/ficha-grados-titulos-http';
import { FichaIdiomaHttp } from './ficha/ficha-idioma-http';
import { FichaOfimaticaHttp } from './ficha/ficha-ofimatica-http';
import { FichaPasantiasHttp } from './ficha/ficha-pasantias-http';
import { FichaPublicacionJuridicaHttp } from './ficha/ficha-publicacion-juridica-http';

/**
 * Adaptador HTTP de la ficha de valoración (`FichaPort`).
 * Fachada: cada grupo de operaciones vive en su propio archivo de `./ficha/`.
 */
@Injectable({ providedIn: 'root' })
export class FichaHttpAdapter implements FichaPort {
  private readonly cabecera = inject(FichaCabeceraHttp);
  private readonly antiguedad = inject(FichaAntiguedadHttp);
  private readonly gradosTitulos = inject(FichaGradosTitulosHttp);
  private readonly amag = inject(FichaAmagHttp);
  private readonly idioma = inject(FichaIdiomaHttp);
  private readonly publicacionJuridica = inject(FichaPublicacionJuridicaHttp);
  private readonly distincion = inject(FichaDistincionHttp);
  private readonly docencia = inject(FichaDocenciaHttp);
  private readonly demerito = inject(FichaDemeritoHttp);
  private readonly estudiosPosgrado = inject(FichaEstudiosPosgradoHttp);
  private readonly pasantias = inject(FichaPasantiasHttp);
  private readonly cursosEspecializacion = inject(FichaCursosEspecializacionHttp);
  private readonly certamenesAcademicos = inject(FichaCertamenesAcademicosHttp);
  private readonly asistenciasEventos = inject(FichaAsistenciasEventosHttp);
  private readonly ofimatica = inject(FichaOfimaticaHttp);

  resolverDelCiclo(dni: string, fechaValoracionId: string): Observable<ResultadoResolverFicha> {
    return this.cabecera.resolverDelCiclo(dni, fechaValoracionId);
  }

  crearBorrador(peticion: CrearBorradorFicha): Observable<FichaValoracion> {
    return this.cabecera.crearBorrador(peticion);
  }

  actualizarDatosPersonales(
    fichaId: string,
    peticion: ActualizarDatosPersonalesFicha,
  ): Observable<FichaValoracion> {
    return this.cabecera.actualizarDatosPersonales(fichaId, peticion);
  }

  obtenerPorId(fichaId: string): Observable<FichaValoracion> {
    return this.cabecera.obtenerPorId(fichaId);
  }

  obtenerPuntajes(fichaId: string): Observable<PuntajesFicha> {
    return this.cabecera.obtenerPuntajes(fichaId);
  }

  obtenerRubroAntiguedad(fichaId: string): Observable<RubroAntiguedad> {
    return this.antiguedad.obtenerRubroAntiguedad(fichaId);
  }

  guardarTitularidad(
    fichaId: string,
    data: TitularidadActual,
    antiguedadId?: string | null,
  ): Observable<FichaValoracion> {
    return this.antiguedad.guardarTitularidad(fichaId, data, antiguedadId);
  }

  guardarPeriodoNivelAnterior(
    fichaId: string,
    data: PeriodoNivelAnterior,
  ): Observable<FichaValoracion> {
    return this.antiguedad.guardarPeriodoNivelAnterior(fichaId, data);
  }

  upsertProvisionalidad(fichaId: string, item: Provisionalidad): Observable<FichaValoracion> {
    return this.antiguedad.upsertProvisionalidad(fichaId, item);
  }

  eliminarProvisionalidad(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.antiguedad.eliminarProvisionalidad(fichaId, itemId);
  }

  upsertColegiatura(fichaId: string, item: Colegiatura): Observable<FichaValoracion> {
    return this.antiguedad.upsertColegiatura(fichaId, item);
  }

  eliminarColegiatura(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.antiguedad.eliminarColegiatura(fichaId, itemId);
  }

  obtenerRubroGradosTitulos(fichaId: string): Observable<RubroGradosTitulos> {
    return this.gradosTitulos.obtenerRubroGradosTitulos(fichaId);
  }

  upsertGradoTitulo(fichaId: string, item: GradoTitulo): Observable<FichaValoracion> {
    return this.gradosTitulos.upsertGradoTitulo(fichaId, item);
  }

  eliminarGradoTitulo(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.gradosTitulos.eliminarGradoTitulo(fichaId, itemId);
  }

  obtenerRubroAmag(fichaId: string): Observable<RubroAmag> {
    return this.amag.obtenerRubroAmag(fichaId);
  }

  upsertEstudioAmag(fichaId: string, item: EstudioAmag): Observable<FichaValoracion> {
    return this.amag.upsertEstudioAmag(fichaId, item);
  }

  eliminarEstudioAmag(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.amag.eliminarEstudioAmag(fichaId, itemId);
  }

  obtenerRubroIdioma(fichaId: string): Observable<RubroIdioma> {
    return this.idioma.obtenerRubroIdioma(fichaId);
  }

  upsertEstudioIdioma(fichaId: string, item: EstudioIdioma): Observable<FichaValoracion> {
    return this.idioma.upsertEstudioIdioma(fichaId, item);
  }

  eliminarEstudioIdioma(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.idioma.eliminarEstudioIdioma(fichaId, itemId);
  }

  obtenerRubroPublicacionJuridica(fichaId: string): Observable<RubroPublicacionJuridica> {
    return this.publicacionJuridica.obtenerRubroPublicacionJuridica(fichaId);
  }

  upsertPublicacionJuridica(
    fichaId: string,
    item: PublicacionJuridica,
  ): Observable<FichaValoracion> {
    return this.publicacionJuridica.upsertPublicacionJuridica(fichaId, item);
  }

  eliminarPublicacionJuridica(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.publicacionJuridica.eliminarPublicacionJuridica(fichaId, itemId);
  }

  obtenerRubroDistincion(fichaId: string): Observable<RubroDistincion> {
    return this.distincion.obtenerRubroDistincion(fichaId);
  }

  upsertDistincion(fichaId: string, item: Distincion): Observable<FichaValoracion> {
    return this.distincion.upsertDistincion(fichaId, item);
  }

  eliminarDistincion(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.distincion.eliminarDistincion(fichaId, itemId);
  }

  obtenerRubroDocencia(fichaId: string): Observable<RubroDocencia> {
    return this.docencia.obtenerRubroDocencia(fichaId);
  }

  upsertDocencia(fichaId: string, item: DocenciaUniversitaria): Observable<FichaValoracion> {
    return this.docencia.upsertDocencia(fichaId, item);
  }

  eliminarDocencia(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.docencia.eliminarDocencia(fichaId, itemId);
  }

  obtenerRubroDemerito(fichaId: string): Observable<RubroDemerito> {
    return this.demerito.obtenerRubroDemerito(fichaId);
  }

  upsertDemerito(fichaId: string, item: Demerito): Observable<FichaValoracion> {
    return this.demerito.upsertDemerito(fichaId, item);
  }

  eliminarDemerito(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.demerito.eliminarDemerito(fichaId, itemId);
  }

  obtenerRubroEstudiosPosgrado(fichaId: string): Observable<RubroEstudiosPosgrado> {
    return this.estudiosPosgrado.obtenerRubroEstudiosPosgrado(fichaId);
  }

  upsertEstudioPosgrado(fichaId: string, item: EstudioPosgrado): Observable<FichaValoracion> {
    return this.estudiosPosgrado.upsertEstudioPosgrado(fichaId, item);
  }

  eliminarEstudioPosgrado(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.estudiosPosgrado.eliminarEstudioPosgrado(fichaId, itemId);
  }

  obtenerRubroPasantias(fichaId: string): Observable<RubroPasantias> {
    return this.pasantias.obtenerRubroPasantias(fichaId);
  }

  upsertPasantia(fichaId: string, item: Pasantia): Observable<FichaValoracion> {
    return this.pasantias.upsertPasantia(fichaId, item);
  }

  eliminarPasantia(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.pasantias.eliminarPasantia(fichaId, itemId);
  }

  obtenerRubroCursosEspecializacion(fichaId: string): Observable<RubroCursosEspecializacion> {
    return this.cursosEspecializacion.obtenerRubroCursosEspecializacion(fichaId);
  }

  upsertCursoEspecializacion(
    fichaId: string,
    item: CursoEspecializacion,
  ): Observable<FichaValoracion> {
    return this.cursosEspecializacion.upsertCursoEspecializacion(fichaId, item);
  }

  eliminarCursoEspecializacion(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.cursosEspecializacion.eliminarCursoEspecializacion(fichaId, itemId);
  }

  obtenerRubroCertamenesAcademicos(fichaId: string): Observable<RubroCertamenesAcademicos> {
    return this.certamenesAcademicos.obtenerRubroCertamenesAcademicos(fichaId);
  }

  upsertCertamenAcademico(fichaId: string, item: CertamenAcademico): Observable<FichaValoracion> {
    return this.certamenesAcademicos.upsertCertamenAcademico(fichaId, item);
  }

  eliminarCertamenAcademico(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.certamenesAcademicos.eliminarCertamenAcademico(fichaId, itemId);
  }

  obtenerRubroAsistenciasEventos(fichaId: string): Observable<RubroAsistenciasEventos> {
    return this.asistenciasEventos.obtenerRubroAsistenciasEventos(fichaId);
  }

  upsertAsistenciaEvento(
    fichaId: string,
    item: AsistenciaEventoAcademico,
  ): Observable<FichaValoracion> {
    return this.asistenciasEventos.upsertAsistenciaEvento(fichaId, item);
  }

  eliminarAsistenciaEvento(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.asistenciasEventos.eliminarAsistenciaEvento(fichaId, itemId);
  }

  obtenerRubroOfimatica(fichaId: string): Observable<RubroOfimatica> {
    return this.ofimatica.obtenerRubroOfimatica(fichaId);
  }

  upsertOfimatica(fichaId: string, item: EstudioOfimatica): Observable<FichaValoracion> {
    return this.ofimatica.upsertOfimatica(fichaId, item);
  }

  eliminarOfimatica(fichaId: string, itemId: string): Observable<FichaValoracion> {
    return this.ofimatica.eliminarOfimatica(fichaId, itemId);
  }
}
