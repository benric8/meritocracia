import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { take } from 'rxjs';
import { detalleDeResultado } from '../../../../../../../application/errors/detalle-error.mapper';
import { MutarItemsRubroAntiguedadUseCase } from '../../../../../../../application/use-cases/meritos/mutar-items-rubro-antiguedad.use-case';
import { CatalogoItem } from '../../../../../../../domain/models/catalogo-item.model';
import { FichaValoracion } from '../../../../../../../domain/models/ficha-valoracion.model';
import { Provisionalidad } from '../../../../../../../domain/models/rubro-antiguedad.model';
import {
  TIEMPO_SERVICIO_CERO,
  TiempoServicio,
} from '../../../../../../../domain/models/tiempo-servicio.model';
import { ALERTAS_PORT } from '../../../../../../../domain/ports/alertas.port';
import {
  dialogoGuardando,
  esIdPersistidoApi,
  formatearFechaCorta,
  mientrasGuardaDialogo,
} from '../../rubros.util';
import {
  FormularioProvisionalidad,
  FormularioProvisionalidadData,
  ProvisionalidadGuardada,
} from '../formulario-provisionalidad/formulario-provisionalidad';

/**
 * Rubro B, 2.º criterio: tabla de provisionalidades con su alta, edición y baja.
 * Las listas las mantiene el rubro; esta sección avisa cada cambio.
 */
@Component({
  selector: 'app-seccion-provisionalidades',
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, MatIconModule],
  templateUrl: './seccion-provisionalidades.html',
  styleUrl: './seccion-provisionalidades.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeccionProvisionalidades {
  private readonly dialog = inject(MatDialog);
  private readonly alertas = inject(ALERTAS_PORT);
  private readonly mutarItems = inject(MutarItemsRubroAntiguedadUseCase);

  readonly fichaId = input<string | null>(null);
  readonly soloLectura = input(false);
  /** Se puede agregar, editar y eliminar (titularidad guardada y ficha editable). */
  readonly puedeEditar = input(false);
  /** La titularidad ya tiene id en el backend (requisito para registrar ítems). */
  readonly titularidadGuardada = input(false);
  readonly cargos = input<CatalogoItem[]>([]);
  readonly provisionalidades = input<Provisionalidad[]>([]);
  readonly suma = input<TiempoServicio>(TIEMPO_SERVICIO_CERO);

  /** El backend guardó o eliminó un ítem y devolvió la ficha. */
  readonly fichaActualizada = output<FichaValoracion>();
  /** Sin ficha: la lista cambió solo en pantalla. */
  readonly provisionalidadesLocales = output<Provisionalidad[]>();

  protected readonly formatearFecha = formatearFechaCorta;

  protected abrir(existente?: Provisionalidad): void {
    if (!this.puedeEditar() && !existente) {
      return;
    }
    if (!this.titularidadGuardada()) {
      void this.alertas.error('Titularidad pendiente', {
        mensaje: 'Guarde primero la titularidad para registrar provisionalidades.',
      });
      return;
    }
    const data: FormularioProvisionalidadData = {
      cargos: this.cargos(),
      provisionalidad: existente ?? null,
    };

    const ref = this.dialog.open(FormularioProvisionalidad, {
      width: '720px',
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
      titulo: 'Eliminar provisionalidad',
      html: '¿Confirma que desea eliminar este periodo de provisionalidad?',
      textoConfirmar: 'Eliminar',
    });
    if (!ok) {
      return;
    }

    const fichaId = this.fichaId();
    if (!fichaId || !esIdPersistidoApi(id)) {
      this.provisionalidadesLocales.emit(this.provisionalidades().filter((p) => p.id !== id));
      return;
    }

    this.mutarItems
      .eliminarProvisionalidad(fichaId, id)
      .pipe(take(1))
      .subscribe((resultado) => {
        if (!resultado.exito) {
          void this.alertas.error(
            'No se pudo eliminar la provisionalidad',
            detalleDeResultado(resultado),
          );
          return;
        }

        this.fichaActualizada.emit(resultado.ficha);
        void this.alertas.exito(
          'Provisionalidad eliminada',
          'El periodo de provisionalidad se eliminó correctamente.',
        );
      });
  }

  private guardar(
    item: ProvisionalidadGuardada,
    ref: MatDialogRef<FormularioProvisionalidad>,
  ): void {
    const registro: Provisionalidad = {
      id: item.id!,
      fechaInicio: item.fechaInicio,
      fechaFin: item.fechaFin,
      tiempoTotal: item.tiempoTotal,
      cargoId: item.cargoId,
      cargoNombre: item.cargoNombre,
      organoJurisdiccional: item.organoJurisdiccional,
      documento: item.documento,
    };

    const fichaId = this.fichaId();
    const esActualizacion = esIdPersistidoApi(registro.id);
    if (!fichaId) {
      const lista = this.provisionalidades();
      const idx = lista.findIndex((p) => p.id === registro.id);
      this.provisionalidadesLocales.emit(
        idx >= 0 ? lista.map((p, i) => (i === idx ? registro : p)) : [...lista, registro],
      );
      ref.close();
      return;
    }

    this.mutarItems
      .upsertProvisionalidad(fichaId, registro)
      .pipe(take(1), mientrasGuardaDialogo(ref))
      .subscribe((resultado) => {
        if (!resultado.exito) {
          void this.alertas.error(
            esActualizacion
              ? 'No se pudo actualizar la provisionalidad'
              : 'No se pudo guardar la provisionalidad',
            detalleDeResultado(resultado),
          );
          return;
        }

        this.fichaActualizada.emit(resultado.ficha);
        ref.close();
        void this.alertas.exito(
          esActualizacion ? 'Provisionalidad actualizada' : 'Provisionalidad guardada',
          esActualizacion
            ? 'El periodo de provisionalidad se actualizó correctamente.'
            : 'El periodo de provisionalidad se guardó correctamente.',
        );
      });
  }
}
