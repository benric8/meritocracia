import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { ResultadoConError } from '../../../../application/errors/detalle-error.mapper';
import {
  ObtenerDatosSigaJuezResultado,
  ObtenerDatosSigaJuezUseCase,
} from '../../../../application/use-cases/meritos/obtener-datos-siga-juez.use-case';
import {
  ObtenerFichaResultado,
  ObtenerFichaUseCase,
} from '../../../../application/use-cases/meritos/obtener-ficha.use-case';
import { ResolverFichaDelCicloUseCase } from '../../../../application/use-cases/meritos/resolver-ficha-del-ciclo.use-case';

/** Lo que reúne Buscar DNI, según el flujo que resolvió el backend. */
export type EventoBusquedaDni =
  | { tipo: 'SIN_RESOLVER'; error: ResultadoConError }
  | { tipo: 'ASIGNADO_A_OTRO' }
  | { tipo: 'EDITABLE' | 'BLOQUEADA'; fichaId: string; obtencion: ObtenerFichaResultado }
  | { tipo: 'NUEVA'; siga: ObtenerDatosSigaJuezResultado }
  | {
      tipo: 'NUEVA_CON_PREVIA';
      siga: ObtenerDatosSigaJuezResultado;
      previa: ObtenerFichaResultado;
      fichaPreviaId: string;
    };

/**
 * Buscar DNI en el registro de ficha: resuelve el flujo del ciclo y trae lo que cada caso necesita.
 *
 * - NUEVA: datos de SIGA (nombre y foto).
 * - NUEVA_CON_PREVIA: SIGA y, en paralelo, la ficha anterior (sexo y fecha de nacimiento).
 * - EDITABLE / BLOQUEADA: la ficha del ciclo vigente.
 * - ASIGNADO_A_OTRO: nada más.
 *
 * No muestra mensajes: la pantalla decide qué hacer con cada evento.
 */
@Injectable({ providedIn: 'root' })
export class BusquedaFichaDni {
  private readonly resolverFicha = inject(ResolverFichaDelCicloUseCase);
  private readonly obtenerFicha = inject(ObtenerFichaUseCase);
  private readonly obtenerDatosSiga = inject(ObtenerDatosSigaJuezUseCase);

  buscar(dni: string, fechaValoracionId: string): Observable<EventoBusquedaDni> {
    return this.resolverFicha.ejecutar(dni, fechaValoracionId).pipe(
      switchMap((resolucion): Observable<EventoBusquedaDni> => {
        if (!resolucion.exito) {
          return of({ tipo: 'SIN_RESOLVER', error: resolucion });
        }

        const resultado = resolucion.resultado;
        switch (resultado.tipo) {
          case 'ASIGNADO_A_OTRO':
            return of({ tipo: 'ASIGNADO_A_OTRO' });

          case 'EDITABLE':
          case 'BLOQUEADA':
            return this.obtenerFicha
              .ejecutar(resultado.fichaId)
              .pipe(
                map((obtencion) => ({
                  tipo: resultado.tipo,
                  fichaId: resultado.fichaId,
                  obtencion,
                })),
              );

          case 'NUEVA_CON_PREVIA':
            return forkJoin({
              siga: this.obtenerDatosSiga.ejecutar(dni),
              previa: this.obtenerFicha.ejecutar(resultado.fichaPreviaId),
            }).pipe(
              map(({ siga, previa }) => ({
                tipo: 'NUEVA_CON_PREVIA' as const,
                siga,
                previa,
                fichaPreviaId: resultado.fichaPreviaId,
              })),
            );

          case 'NUEVA':
            return this.obtenerDatosSiga
              .ejecutar(dni)
              .pipe(map((siga) => ({ tipo: 'NUEVA' as const, siga })));
        }
      }),
    );
  }
}
