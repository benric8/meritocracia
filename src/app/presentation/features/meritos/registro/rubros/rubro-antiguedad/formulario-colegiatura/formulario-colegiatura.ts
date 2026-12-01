import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CatalogoItem } from '../../../../../../../domain/models/catalogo-item.model';
import { Colegiatura } from '../../../../../../../domain/models/rubro-antiguedad.model';
import {
  aDateDesdeIso,
  aFechaIsoLocal,
  crearFiltroFechaMaxima,
  esIdPersistidoApi,
  nuevoIdLocal,
} from '../../rubros.util';

export interface FormularioColegiaturaData {
  colegios: CatalogoItem[];
  fechaValoracion: string | null;
  colegiatura?: Colegiatura | null;
}

export type ColegiaturaGuardada = Omit<Colegiatura, 'id'> & { id?: string };

@Component({
  selector: 'app-formulario-colegiatura',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatIconModule,
  ],
  providers: [
    provideNativeDateAdapter(),
    { provide: MAT_DATE_LOCALE, useValue: 'es-PE' },
  ],
  templateUrl: './formulario-colegiatura.html',
  styleUrl: './formulario-colegiatura.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormularioColegiatura implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<FormularioColegiatura>);
  private readonly data = inject<FormularioColegiaturaData>(MAT_DIALOG_DATA);

  protected readonly calculoPendiente = signal(!this.data.colegiatura);

  readonly guardar = output<ColegiaturaGuardada>();

  protected readonly colegios = this.data.colegios;
  protected readonly esEdicion = !!this.data.colegiatura;
  protected readonly esActualizacion = esIdPersistidoApi(this.data.colegiatura?.id);
  protected readonly anios = signal(this.data.colegiatura?.anios ?? 0);
  protected readonly sinFechaValoracion = !this.data.fechaValoracion;

  /** Solo fechas del año actual hacia atrás (sin fechas futuras). */
  protected readonly fechaMaximaColegiatura = (() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  })();

  protected readonly filtroFechaColegiatura = crearFiltroFechaMaxima(
    () => this.fechaMaximaColegiatura
  );

  protected readonly formulario = this.fb.group({
    colegioId: this.fb.nonNullable.control(
      this.data.colegiatura?.colegioId ?? '',
      Validators.required
    ),
    fechaColegiatura: this.fb.control<Date | null>(
      aDateDesdeIso(this.data.colegiatura?.fechaColegiatura),
      Validators.required
    ),
  });

  ngOnInit(): void {
    this.formulario.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.calculoPendiente.set(true));

  }

  protected onCerrar(): void {
    this.dialogRef.close();
  }

  protected onGuardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const raw = this.formulario.getRawValue();
    const colegio = this.colegios.find((c) => c.id === raw.colegioId);
    if (!raw.fechaColegiatura || !colegio) {
      return;
    }

    if (raw.fechaColegiatura.getTime() > this.fechaMaximaColegiatura.getTime()) {
      this.formulario.controls.fechaColegiatura.setErrors({ fechaFutura: true });
      this.formulario.controls.fechaColegiatura.markAsTouched();
      return;
    }

    this.guardar.emit({
      id: this.data.colegiatura?.id ?? nuevoIdLocal('col'),
      colegioId: colegio.id,
      colegioNombre: colegio.nombre,
      fechaColegiatura: aFechaIsoLocal(raw.fechaColegiatura),
      anios: this.anios(),
    });
  }

}
