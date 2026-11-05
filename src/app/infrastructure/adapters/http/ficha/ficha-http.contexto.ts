import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../../environments/environment';
import { tokenNiveles } from '../../../../domain/commons/constants';
import { ErrorNegocioApi } from '../../../../domain/errors/error-negocio-api';
import {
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
} from '../../../../domain/models/ficha-valoracion.model';
import { SESION_PORT } from '../../../../domain/ports/sesion.port';
import { RubrosMaestroStore } from '../../../stores/rubros-maestro.store';

/**
 * Lo que comparten los adaptadores HTTP de la ficha: cliente, sesión, catálogo de rubros
 * y la ficha en memoria (cada operación de un rubro devuelve la ficha completa actualizada).
 */
@Injectable({ providedIn: 'root' })
export class FichaHttpContexto {
  readonly http = inject(HttpClient);

  readonly sesion = inject(SESION_PORT);

  readonly rubrosMaestro = inject(RubrosMaestroStore);

  /** Cache local para mutaciones de rubros tras crear/obtener la ficha. */
  readonly fichasEnMemoria = new Map<string, FichaValoracion>();

  get baseUrl(): string {
    return environment.urlApi;
  }

  asegurarTokenOpciones(): void {
    if (this.sesion.getTokenNivel() !== tokenNiveles.NIVEL_OPCIONES) {
      throw new Error('Se requiere una sesión con perfil cargado para gestionar fichas.');
    }
  }

  obtenerRegistradorId(): number {
    const id = this.sesion.getIdUsuarioAlmacenado();
    if (id == null || !Number.isFinite(id) || id <= 0) {
      throw new ErrorNegocioApi({
        mensaje: 'No se pudo identificar al registrador en sesión. Vuelva a iniciar sesión.',
      });
    }
    return id;
  }

  asegurarFichaEnMemoria(fichaId: string): FichaValoracion {
    const id = fichaId.trim();
    const existente = this.fichasEnMemoria.get(id);
    if (existente) {
      return existente;
    }

    const ahora = new Date().toISOString();
    const stub: FichaValoracion = {
      id,
      estado: 'BORRADOR',
      nivelId: '',
      nivelNombre: '',
      fechaValoracionId: '',
      fechaValoracionSnapshot: '',
      datosPersonales: {
        dni: '',
        nombreCompleto: '',
        foto: '',
        fechaNacimiento: '',
        sexo: 'M',
        edad: null,
      },
      fichaPreviaId: null,
      rubroAntiguedad: crearRubroAntiguedadVacio(),
      rubroGradosTitulos: crearRubroGradosTitulosVacio(),
      rubroAmag: crearRubroAmagVacio(),
      rubroIdioma: crearRubroIdiomaVacio(),
      rubroPublicacionJuridica: crearRubroPublicacionJuridicaVacio(),
      rubroDistincion: crearRubroDistincionVacio(),
      rubroDocencia: crearRubroDocenciaVacio(),
      rubroDemerito: crearRubroDemeritoVacio(),
      rubroEstudiosPosgrado: crearRubroEstudiosPosgradoVacio(),
      rubroPasantias: crearRubroPasantiasVacio(),
      rubroCursosEspecializacion: crearRubroCursosEspecializacionVacio(),
      rubroCertamenesAcademicos: crearRubroCertamenesAcademicosVacio(),
      rubroAsistenciasEventos: crearRubroAsistenciasEventosVacio(),
      rubroOfimatica: crearRubroOfimaticaVacio(),
      puntajeRubroE: 0,
      puntajeTotal: 0,
      creadoEn: ahora,
      actualizadoEn: ahora,
    };
    this.fichasEnMemoria.set(id, stub);
    return stub;
  }

  guardarEnMemoria(ficha: FichaValoracion): FichaValoracion {
    this.fichasEnMemoria.set(ficha.id, ficha);
    return ficha;
  }

  /** Guarda en memoria la ficha con el detalle de un rubro y la devuelve. */
  conRubro<K extends keyof FichaValoracion>(
    campo: K,
    fichaId: string,
    rubro: FichaValoracion[K],
  ): FichaValoracion {
    const ficha = this.asegurarFichaEnMemoria(fichaId);
    return this.guardarEnMemoria({
      ...ficha,
      [campo]: rubro,
      actualizadoEn: new Date().toISOString(),
    });
  }

  /** Id del rubro en el catálogo maestro, por su código (B, C, …, E). */
  idRubro(codigo: string): number {
    const rubro = this.rubrosMaestro.rubros().find((item) => item.codigo === codigo);
    if (!rubro) {
      throw new ErrorNegocioApi({
        mensaje: `No se encontró el rubro ${codigo} en el catálogo maestro.`,
      });
    }
    return rubro.idRubro;
  }
}
