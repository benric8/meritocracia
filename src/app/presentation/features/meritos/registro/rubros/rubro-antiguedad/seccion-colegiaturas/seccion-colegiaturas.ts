import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { take } from 'rxjs';
import { detalleDeResultado } from '../../../../../../../application/errors/detalle-error.mapper';
import { MutarItemsRubroAntiguedadUseCase } from '../../../../../../../application/use-cases/meritos/mutar-items-rubro-antiguedad.use-case';
import { CatalogoItem } from '../../../../../../../domain/models/catalogo-item.model';
import { FichaValoracion } from '../../../../../../../domain/models/ficha-valoracion.model';
import { Colegiatura } from '../../../../../../../domain/models/rubro-antiguedad.model';
import { ALERTAS_PORT } from '../../../../../../../domain/ports/alertas.port';
import {
  dialogoGuardando,
  esIdPersistidoApi,
  formatearFechaCorta,
  mientrasGuardaDialogo,
} from '../../rubros.util';
import {
  ColegiaturaGuardada,
  FormularioColegiatura,
  FormularioColegiaturaData,
} from '../formulario-colegiatura/formulario-colegiatura';

/**
 * Rubro B, 3.er criterio: tabla de colegiaturas con su alta, edición y baja.
 * La lista la mantiene el rubro (que también recalcula los años); esta sección avisa cada cambio.
 */
@Component({
  selector: 'app-seccion-colegiaturas',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './seccion-colegiaturas.html',
  styleUrl: './seccion-colegiaturas.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeccionColegiaturas {
  private readonly dialog = inject(MatDialog);
  private readonly alertas = inject(ALERTAS_PORT);
  private readonly mutarItems = inject(MutarItemsRubroAntiguedadUseCase);

  readonly fichaId = input<string | null>(null);
  readonly soloLectura = input(false);
  /** Se puede agregar, editar y eliminar (titularidad guardada y ficha editable). */
  readonly puedeEditar = input(false);
  /** La titularidad ya tiene id en el backend (requisito para registrar ítems). */
  readonly titularidadGuardada = input(false);
  readonly colegios = input<CatalogoItem[]>([]);
  readonly fechaValoracion = input<string | null>(null);
  readonly colegiaturas = input<Colegiatura[]>([]);

  /** El backend guardó o eliminó un ítem y devolvió la ficha. */
  readonly fichaActualizada = output<FichaValoracion>();
  /** Sin ficha: la lista cambió solo en pantalla. */
  readonly colegiaturasLocales = output<Colegiatura[]>();

  protected readonly formatearFecha = formatearFechaCorta;

  protected abrir(existente?: Colegiatura): void {
    if (!this.puedeEditar() && !existente) {
      return;
    }
    if (!this.titularidadGuardada()) {
      void this.alertas.error('Titularidad pendiente', {
        mensaje: 'Guarde primero la titularidad para registrar colegiaturas.',
      });
      return;
    }
    const data: FormularioColegiaturaData = {
      colegios: this.colegios(),
      fechaValoracion: this.fechaValoracion(),
      colegiatura: existente ?? null,
    };

    const ref = this.dialog.open(FormularioColegiatura, {
      width: '560px',
      maxWidth: '95vw',
      autoFocus: 'first-tabbable',
      panelClass: 'mc-dialog-panel',
      data,
    });

    const sub = ref.componentInstance.guardar.subscribe((item) => {
      if (dialogoGuardando(ref)) {
        return;
      }
      this.guardar(item, ref);
    });
    ref.afterClosed().subscribe(() => sub.unsubscribe());
  }

  protected async eliminar(id: string): Promise<void> {
    const ok = await this.alertas.confirmar({
      icono: 'warning',
      titulo: 'Eliminar colegiatura',
      html: '¿Confirma que desea eliminar esta colegiatura?',
      textoConfirmar: 'Eliminar',
    });
    if (!ok) {
      return;
    }

    const fichaId = this.fichaId();
    if (!fichaId || !esIdPersistidoApi(id)) {
      this.colegiaturasLocales.emit(this.colegiaturas().filter((c) => c.id !== id));
      return;
    }

    this.mutarItems
      .eliminarColegiatura(fichaId, id)
      .pipe(take(1))
      .subscribe((resultado) => {
        if (!resultado.exito) {
          void this.alertas.error(
            'No se pudo eliminar la colegiatura',
            detalleDeResultado(resultado),
          );
          return;
        }

        this.fichaActualizada.emit(resultado.ficha);
        void this.alertas.exito(
          'Colegiatura eliminada',
          'La colegiatura se eliminó correctamente.',
        );
      });
  }

  private guardar(item: ColegiaturaGuardada, ref: MatDialogRef<FormularioColegiatura>): void {
    const registro: Colegiatura = {
      id: item.id!,
      colegioId: item.colegioId,
      colegioNombre: item.colegioNombre,
      fechaColegiatura: item.fechaColegiatura,
      anios: item.anios,
    };

    const fichaId = this.fichaId();
    const esActualizacion = esIdPersistidoApi(registro.id);
    if (!fichaId) {
      const lista = this.colegiaturas();
      const idx = lista.findIndex((c) => c.id === registro.id);
      this.colegiaturasLocales.emit(
        idx >= 0 ? lista.map((c, i) => (i === idx ? registro : c)) : [...lista, registro],
      );
      ref.close();
      return;
    }

    this.mutarItems
      .upsertColegiatura(fichaId, registro)
      .pipe(take(1), mientrasGuardaDialogo(ref))
      .subscribe((resultado) => {
        if (!resultado.exito) {
          void this.alertas.error(
            esActualizacion
              ? 'No se pudo actualizar la colegiatura'
              : 'No se pudo guardar la colegiatura',
            detalleDeResultado(resultado),
          );
          return;
        }

        this.fichaActualizada.emit(resultado.ficha);
        ref.close();
        void this.alertas.exito(
          esActualizacion ? 'Colegiatura actualizada' : 'Colegiatura guardada',
          esActualizacion
            ? 'La colegiatura se actualizó correctamente.'
            : 'La colegiatura se guardó correctamente.',
        );
      });
  }
}
