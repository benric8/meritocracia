import { DestroyRef, inject, Injectable, signal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subscription, take } from 'rxjs';
import { detalleDeResultado } from '../../../../application/errors/detalle-error.mapper';
import { ObtenerPuntajesFichaUseCase } from '../../../../application/use-cases/meritos/obtener-puntajes-ficha.use-case';
import {
  FichaValoracion,
  PuntajesFicha,
  puntajeRubroDe,
} from '../../../../domain/models/ficha-valoracion.model';
import { ALERTAS_PORT } from '../../../../domain/ports/alertas.port';
import {
  CargadorRubro,
  CODIGOS_RUBRO,
  CODIGOS_SUBRUBRO_E,
  CodigoRubro,
  configRubro,
  esCodigoRubro,
  RubrosPorCodigo,
} from './rubros/rubros-panel/rubros-panel.config';

/** Estado de un rubro en pantalla. */
interface EstadoRubro {
  /** Detalle mostrado (el de la ficha o el cargado del API). */
  datos: unknown;
  puntaje: number;
  cargando: boolean;
}

const ESTADO_VACIO: EstadoRubro = { datos: null, puntaje: 0, cargando: false };

function porRubro<V>(crear: (codigo: CodigoRubro) => V): Record<CodigoRubro, V> {
  return Object.fromEntries(CODIGOS_RUBRO.map((codigo) => [codigo, crear(codigo)])) as Record<
    CodigoRubro,
    V
  >;
}

/**
 * Estado de la ficha en la pantalla de registro: un solo lugar para los rubros y los puntajes.
 *
 * Se provee en `Registro` (una instancia por pantalla) y lo comparte el panel de rubros.
 * El registro solo le entrega la ficha (`cargarFicha`) o la limpia (`limpiar`); el panel
 * pide el detalle de cada rubro al abrirlo y le avisa los cambios de los rubros.
 */
@Injectable()
export class FichaRegistroStore {
  private readonly destroyRef = inject(DestroyRef);
  private readonly alertas = inject(ALERTAS_PORT);
  private readonly obtenerPuntajes = inject(ObtenerPuntajesFichaUseCase);
  private readonly cargadores: Record<CodigoRubro, CargadorRubro<unknown>> = porRubro((codigo) =>
    inject(configRubro(codigo).cargador)
  );

  private readonly estados: Record<CodigoRubro, WritableSignal<EstadoRubro>> = porRubro(() =>
    signal<EstadoRubro>(ESTADO_VACIO)
  );
  /** Ficha para la que ya se cargó el detalle de cada rubro (evita pedirlo de nuevo). */
  private readonly cargadoPara: Partial<Record<CodigoRubro, string>> = {};
  /** Cargas en curso, para cancelarlas si cambia la ficha. */
  private readonly cargas: Partial<Record<CodigoRubro, Subscription>> = {};
  private nivelId: string | null = null;
  private solicitudPuntajes = 0;

  private readonly fichaIdActual = signal<string | null>(null);
  private readonly puntajeTotalActual = signal(0);
  private readonly puntajeEActual = signal(0);

  readonly fichaId = this.fichaIdActual.asReadonly();
  readonly puntajeTotal = this.puntajeTotalActual.asReadonly();
  /** Puntaje oficial del rubro E (no es la suma de sus subrubros). */
  readonly puntajeRubroE = this.puntajeEActual.asReadonly();

  // ---- Lectura ----

  datos<K extends CodigoRubro>(codigo: K): RubrosPorCodigo[K] | null {
    return this.estados[codigo]().datos as RubrosPorCodigo[K] | null;
  }

  cargando(codigo: CodigoRubro): boolean {
    return this.estados[codigo]().cargando;
  }

  puntaje(codigo: CodigoRubro): number {
    return this.estados[codigo]().puntaje;
  }

  /** Puntaje de un rubro del catálogo maestro (E es el oficial; sin detalle, 0). */
  puntajeRubro(codigo: string): number {
    if (codigo === 'E') {
      return this.puntajeEActual();
    }
    return esCodigoRubro(codigo) ? this.puntaje(codigo) : 0;
  }

  // ---- Ficha ----

  /**
   * Ficha mostrada en pantalla: nueva, buscada, abierta desde la bandeja o tras guardar la cabecera.
   * Los rubros ya cargados del API para esta ficha se conservan; los demás toman el detalle de la ficha.
   * Si cambió el cargo de la misma ficha, el backend recalculó antigüedad y puntaje: se recargan.
   */
  cargarFicha(ficha: FichaValoracion): void {
    const mismaFicha = this.fichaIdActual() === ficha.id;
    const cambioCargo = mismaFicha && !!this.nivelId && this.nivelId !== ficha.nivelId;
    if (!mismaFicha) {
      this.cancelarCargas();
    }

    this.fichaIdActual.set(ficha.id);
    this.nivelId = ficha.nivelId;
    this.puntajeTotalActual.set(ficha.puntajeTotal);
    this.puntajeEActual.set(ficha.puntajeRubroE ?? 0);
    for (const codigo of CODIGOS_RUBRO) {
      if (!this.estaCargado(codigo)) {
        this.tomarDeFicha(codigo, ficha);
      }
    }

    if (cambioCargo) {
      if (this.estaCargado('B')) {
        delete this.cargadoPara.B;
        this.cargarRubro('B', ficha.id);
      }
      this.refrescarPuntajesOficiales();
    }
  }

  /** Sin ficha en pantalla (DNI cambiado o formulario limpio). */
  limpiar(): void {
    this.cancelarCargas();
    this.fichaIdActual.set(null);
    this.nivelId = null;
    this.puntajeTotalActual.set(0);
    this.puntajeEActual.set(0);
    for (const codigo of CODIGOS_RUBRO) {
      delete this.cargadoPara[codigo];
      this.estados[codigo].set(ESTADO_VACIO);
    }
  }

  /**
   * Un rubro guardó o eliminó un ítem y devolvió la ficha actualizada.
   * Toma sus puntajes y pide al backend los oficiales.
   */
  aplicarFichaActualizada(ficha: FichaValoracion): void {
    for (const codigo of CODIGOS_RUBRO) {
      const config = configRubro(codigo);
      const detalle = config.deFicha(ficha);
      const reemplazar = !this.estaCargado(codigo) || (config.datosDesdeFicha && !!detalle);
      this.actualizarEstado(codigo, {
        puntaje: config.puntaje(detalle),
        ...(reemplazar ? { datos: detalle } : {}),
      });
    }
    this.puntajeTotalActual.set(ficha.puntajeTotal);
    this.puntajeEActual.set(ficha.puntajeRubroE ?? 0);
    this.refrescarPuntajesOficiales();
  }

  /** El componente de un rubro avisa un nuevo puntaje (p. ej. tras recalcular). */
  actualizarPuntaje(codigo: CodigoRubro, puntaje: number): void {
    this.actualizarEstado(codigo, { puntaje });
  }

  // ---- Carga del detalle ----

  /** Al abrir un rubro con panel propio: trae su detalle si aún no está. */
  abrirRubro(codigo: CodigoRubro): void {
    const fichaId = this.fichaIdActual();
    if (fichaId && !this.estaCargado(codigo) && !this.cargando(codigo)) {
      this.cargarRubro(codigo, fichaId);
    }
  }

  /** Al abrir el rubro E: trae el detalle de sus seis subrubros. */
  abrirRubroE(): void {
    for (const codigo of CODIGOS_SUBRUBRO_E) {
      this.abrirRubro(codigo);
    }
  }

  private cargarRubro(codigo: CodigoRubro, fichaId: string): void {
    const config = configRubro(codigo);
    this.cargas[codigo]?.unsubscribe();
    this.actualizarEstado(codigo, { cargando: true });

    this.cargas[codigo] = this.cargadores[codigo]
      .ejecutar(fichaId)
      .pipe(
        take(1),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          delete this.cargas[codigo];
          this.actualizarEstado(codigo, { cargando: false });
        })
      )
      .subscribe((resultado) => {
        if (!resultado.exito) {
          const tipo = codigo.startsWith('E') ? 'subrubro' : 'rubro';
          void this.alertas.error(
            `No se pudo cargar el ${tipo} ${codigo}`,
            detalleDeResultado(resultado)
          );
          return;
        }

        this.cargadoPara[codigo] = fichaId;
        this.actualizarEstado(codigo, {
          datos: resultado.rubro,
          puntaje: config.puntaje(resultado.rubro),
        });
      });
  }

  private cancelarCargas(): void {
    for (const codigo of CODIGOS_RUBRO) {
      this.cargas[codigo]?.unsubscribe();
    }
  }

  // ---- Puntajes oficiales ----

  private refrescarPuntajesOficiales(): void {
    const id = this.fichaIdActual()?.trim() ?? '';
    if (!id) {
      return;
    }

    const solicitud = ++this.solicitudPuntajes;
    this.obtenerPuntajes
      .ejecutar(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        if (solicitud !== this.solicitudPuntajes || this.fichaIdActual() !== id || !resultado.exito) {
          return;
        }
        this.aplicarPuntajesOficiales(resultado.puntajes);
      });
  }

  private aplicarPuntajesOficiales(puntajes: PuntajesFicha): void {
    this.puntajeTotalActual.set(puntajes.puntajeTotal);

    for (const codigo of CODIGOS_RUBRO) {
      const puntaje = puntajeRubroDe(puntajes, codigo);
      if (puntaje == null) {
        continue;
      }
      const datos = this.estados[codigo]().datos;
      this.actualizarEstado(codigo, {
        puntaje,
        ...(datos ? { datos: configRubro(codigo).conPuntaje(datos, puntaje) } : {}),
      });
    }

    const puntajeE = puntajeRubroDe(puntajes, 'E');
    if (puntajeE != null) {
      this.puntajeEActual.set(puntajeE);
    }
  }

  // ---- Auxiliares ----

  private estaCargado(codigo: CodigoRubro): boolean {
    const fichaId = this.fichaIdActual();
    return !!fichaId && this.cargadoPara[codigo] === fichaId;
  }

  private tomarDeFicha(codigo: CodigoRubro, ficha: FichaValoracion): void {
    delete this.cargadoPara[codigo];
    const config = configRubro(codigo);
    const detalle = config.deFicha(ficha);
    this.actualizarEstado(codigo, { datos: detalle, puntaje: config.puntaje(detalle) });
  }

  private actualizarEstado(codigo: CodigoRubro, cambios: Partial<EstadoRubro>): void {
    this.estados[codigo].update((estado) => ({ ...estado, ...cambios }));
  }
}
