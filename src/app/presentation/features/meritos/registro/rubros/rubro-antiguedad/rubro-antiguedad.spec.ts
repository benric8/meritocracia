import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { GuardarTitularidadFichaUseCase } from '../../../../../../application/use-cases/meritos/guardar-titularidad-ficha.use-case';
import { GuardarPeriodoNivelAnteriorFichaUseCase } from '../../../../../../application/use-cases/meritos/guardar-periodo-nivel-anterior-ficha.use-case';
import { ListarCatalogosAntiguedadUseCase } from '../../../../../../application/use-cases/meritos/listar-catalogos-antiguedad.use-case';
import { MutarItemsRubroAntiguedadUseCase } from '../../../../../../application/use-cases/meritos/mutar-items-rubro-antiguedad.use-case';
import { crearRubroAntiguedadVacio } from '../../../../../../domain/models/ficha-valoracion.model';
import { ALERTAS_PORT } from '../../../../../../domain/ports/alertas.port';
import { crearAlertasPortMock } from '../../../../../../testing/alertas-port.mock';
import { RubroAntiguedadComponent } from './rubro-antiguedad';

describe('Antigüedad con resultados oficiales', () => {
  it('muestra el tiempo del API, lo marca pendiente al editar y aplica el resultado del guardado', () => {
    const rubro = crearRubroAntiguedadVacio();
    rubro.id = '10';
    rubro.titularidad = {
      ...rubro.titularidad, distritoJudicialId: '1', cargoTitularId: '1',
      fechaJuramentacion: '2020-02-29', horaJuramento: '08:00', primeraEspecialidadId: '1',
      tiempoTotal: { anios: 4, meses: 2, dias: 1, etiqueta: '4 aa 2 mm 1 dd' }, puntaje: 9,
    };
    const guardado = {
      ...rubro, titularidad: {
        ...rubro.titularidad, puntaje: 0,
        tiempoTotal: { anios: 3, meses: 1, dias: 2, etiqueta: '3 aa 1 mm 2 dd' },
      },
    };
    const guardar = vi.fn(() => of({ exito: true, ficha: { rubroAntiguedad: guardado } }));
    TestBed.configureTestingModule({
      imports: [RubroAntiguedadComponent],
      providers: [
        { provide: ALERTAS_PORT, useValue: crearAlertasPortMock() },
        { provide: GuardarTitularidadFichaUseCase, useValue: { ejecutar: guardar } },
        { provide: GuardarPeriodoNivelAnteriorFichaUseCase, useValue: {} },
        { provide: MutarItemsRubroAntiguedadUseCase, useValue: {} },
        { provide: ListarCatalogosAntiguedadUseCase, useValue: { ejecutar: () => of({
          exito: true, catalogos: {
            distritosJudiciales: [{ id: '1', nombre: 'Lima' }],
            cargosTitular: [{ id: '1', nombre: 'Superior' }], cargosProvisional: [],
            especialidades: [{ id: '1', nombre: 'Civil' }],
            nivelesInmediatosAnteriores: [], colegiosAbogados: [],
          },
        }) } },
      ],
    });
    // Sin proveedor de cálculos locales: la pantalla solo usa resultados del API.
    const fixture = TestBed.createComponent(RubroAntiguedadComponent);
    fixture.componentRef.setInput('fichaId', '40');
    fixture.componentRef.setInput('fechaValoracion', '2026-11-12');
    fixture.componentRef.setInput('rubroInicial', rubro);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const tiempo = () => Array.from(fixture.nativeElement.querySelectorAll('input') as NodeListOf<HTMLInputElement>)
      .find(input => input.value === '4 aa 2 mm 1 dd' || input.value === '3 aa 1 mm 2 dd' || input.value === 'Se calculará al guardar');
    expect(tiempo()?.value).toBe('4 aa 2 mm 1 dd');
    component['formularioTitular'].controls.fechaCese.setValue(new Date(2022, 0, 31));
    fixture.detectChanges();
    expect(tiempo()?.value).toBe('Se calculará al guardar');
    expect(component['puntajeTitular']()).toBe(9);
    component['onGuardarTitularidad']();
    fixture.detectChanges();
    expect(guardar).toHaveBeenCalledOnce();
    expect(component['tiempoTitular']().etiqueta).toBe('3 aa 1 mm 2 dd');
    expect(component['puntajeTitular']()).toBe(0);
    expect(component['usuarioEditoTitular']()).toBe(false);
  });
});
