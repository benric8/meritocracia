import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { take } from 'rxjs';
import { FichaValoracion } from '../../../../../../domain/models/ficha-valoracion.model';
import { RubroMaestro } from '../../../../../../domain/models/rubro-maestro.model';
import { ALERTAS_PORT } from '../../../../../../domain/ports/alertas.port';
import { RubrosMaestroStore } from '../../../../../../infrastructure/stores/rubros-maestro.store';
import { FichaRegistroStore } from '../../ficha-registro.store';
import { RubroAmagComponent } from '../rubro-amag/rubro-amag';
import { RubroAntiguedadComponent } from '../rubro-antiguedad/rubro-antiguedad';
import { RubroDemeritoComponent } from '../rubro-demerito/rubro-demerito';
import { RubroDistincionComponent } from '../rubro-distincion/rubro-distincion';
import { RubroDocenciaComponent } from '../rubro-docencia/rubro-docencia';
import { RubroGradosTitulosComponent } from '../rubro-grados-titulos/rubro-grados-titulos';
import { RubroIdiomaComponent } from '../rubro-idioma/rubro-idioma';
import { RubroProduccion } from '../rubro-produccion/rubro-produccion';
import { RubroPublicacionJuridicaComponent } from '../rubro-publicacion-juridica/rubro-publicacion-juridica';
import { RubroSubrubrosPanel } from '../rubro-subrubros-panel/rubro-subrubros-panel';
import { formatearPuntaje } from '../rubros.util';
import { CodigoRubro, CONFIG_RUBROS, esCodigoRubro, RubrosPorCodigo } from './rubros-panel.config';

/**
 * Acordeón de rubros de la ficha. El estado (detalle, puntajes, cargas) vive en
 * `FichaRegistroStore`; este componente solo lo muestra y le pasa los eventos.
 */
@Component({
  selector: 'app-rubros-panel',
  standalone: true,
  imports: [
    MatExpansionModule,
    MatProgressSpinnerModule,
    RubroProduccion,
    RubroAntiguedadComponent,
    RubroGradosTitulosComponent,
    RubroAmagComponent,
    RubroIdiomaComponent,
    RubroPublicacionJuridicaComponent,
    RubroDistincionComponent,
    RubroDocenciaComponent,
    RubroDemeritoComponent,
    RubroSubrubrosPanel,
  ],
  templateUrl: './rubros-panel.html',
  styleUrl: './rubros-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RubrosPanel {
  private readonly destroyRef = inject(DestroyRef);
  private readonly alertas = inject(ALERTAS_PORT);
  private readonly rubrosMaestroStore = inject(RubrosMaestroStore);
  private readonly ficha = inject(FichaRegistroStore);

  readonly fechaValoracion = input<string | null>(null);
  /** Cargo de la ficha: lo usa el rubro B para sus catálogos. */
  readonly nivelId = input<string | null>(null);
  readonly soloLectura = input(false);
  readonly rubrosMaestro = input<RubroMaestro[]>([]);

  /** Un rubro devolvió la ficha actualizada (el store ya tomó sus puntajes). */
  readonly fichaActualizada = output<FichaValoracion>();

  protected readonly formatearPuntaje = formatearPuntaje;
  protected readonly fichaId = this.ficha.fichaId;

  // ---- Lectura desde la plantilla ----

  protected datos<K extends CodigoRubro>(codigo: K): RubrosPorCodigo[K] | null {
    return this.ficha.datos(codigo);
  }

  protected cargando(codigo: CodigoRubro): boolean {
    return this.ficha.cargando(codigo);
  }

  protected puntaje(codigo: CodigoRubro): number {
    return this.ficha.puntaje(codigo);
  }

  /** Puntaje que se muestra en la cabecera de cada rubro del catálogo. */
  protected puntajeRubro(codigo: string): number {
    return this.ficha.puntajeRubro(codigo);
  }

  protected cargandoRubro(rubro: RubroMaestro): boolean {
    return esCodigoRubro(rubro.codigo) && this.ficha.cargando(rubro.codigo);
  }

  protected mensajeCargaRubro(rubro: RubroMaestro): string {
    const texto = esCodigoRubro(rubro.codigo)
      ? CONFIG_RUBROS[rubro.codigo].textoCarga
      : undefined;
    return texto ?? 'Cargando…';
  }

  protected expandidoPorDefecto(codigo: string): boolean {
    const primeroConDetalle = this.rubrosMaestro().find((rubro) => rubro.tieneDetalle);
    return primeroConDetalle ? primeroConDetalle.codigo === codigo : codigo === 'B';
  }

  // ---- Eventos ----

  protected onRubroAbierto(rubro: RubroMaestro): void {
    if (rubro.tieneSubrubros) {
      this.cargarSubrubros(rubro);
      if (rubro.codigo === 'E') {
        this.ficha.abrirRubroE();
      }
      return;
    }

    if (esCodigoRubro(rubro.codigo)) {
      this.ficha.abrirRubro(rubro.codigo);
    }
  }

  /** El componente del rubro avisa un nuevo puntaje (p. ej. tras recalcular). */
  protected onPuntaje(codigo: CodigoRubro, puntaje: number): void {
    this.ficha.actualizarPuntaje(codigo, puntaje);
  }

  protected onFichaActualizada(ficha: FichaValoracion): void {
    this.ficha.aplicarFichaActualizada(ficha);
    this.fichaActualizada.emit(ficha);
  }

  private cargarSubrubros(rubro: RubroMaestro): void {
    this.rubrosMaestroStore
      .asegurarSubrubrosCargados(rubro.idRubro)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((exito) => {
        if (exito) {
          return;
        }

        void this.alertas.error(`No se pudieron cargar los subrubros del rubro ${rubro.codigo}`, {
          mensaje:
            this.rubrosMaestroStore.errorSubrubros(rubro.idRubro) ??
            'No se pudo obtener el catálogo de subrubros.',
        });
      });
  }
}
