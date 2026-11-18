import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Careo } from './careo';

describe('Careo', () => {
  let component: Careo;
  let fixture: ComponentFixture<Careo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Careo],
    }).compileComponents();

    fixture = TestBed.createComponent(Careo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
