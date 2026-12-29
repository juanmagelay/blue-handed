import { DurableObject } from "cloudflare:workers";
import { Reparto, type Apartado, type Motivo, type Que } from "./reparto";

// Donde viven las cuentas del reparto. Hay uno solo para todos, así dos pedidos juntos no se pasan del tope.
// Se borra entero todos los días, aunque no juegue nadie.
export class Contador extends DurableObject {
  private reparto = new Reparto(this.ctx.storage.kv, (termina) => {
    this.vaciar();
    void this.ctx.storage.setAlarm(termina);
  });

  apartar(quien: string, que: Que): Apartado | Motivo {
    return this.reparto.apartar(quien, que, Date.now());
  }

  corregir(quien: string, que: Que, cuando: Apartado, gasto: number | null): void {
    this.reparto.corregir(quien, que, cuando, gasto);
  }

  alarm(): void {
    this.vaciar();
  }

  private vaciar(): void {
    for (const [clave] of [...this.ctx.storage.kv.list()]) this.ctx.storage.kv.delete(clave);
  }
}
