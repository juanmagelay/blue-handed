// Lo que se usa de Cloudflare para guardar las cuentas del cupo.
declare module "cloudflare:workers" {
  export class DurableObject {
    protected ctx: {
      storage: {
        kv: { get(clave: string): number | undefined; put(clave: string, valor: number): void; delete(clave: string): boolean; list(): Iterable<[string, number]> };
        setAlarm(cuando: number): Promise<void>;
      };
    };
  }
}

// Lo completa la configuración de Vite al armar el juego.
declare module "virtual:norma" {
  export const instrucciones: import("./instrucciones").Instrucciones | null;
  export const clave: string;
  // Quién pasa la voz a texto mientras se desarrolla. En la versión publicada no está.
  export const oidoRemoto: string | null;
}
