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
  // Las de los dos idiomas, o ninguna.
  export const instrucciones: Record<import("../src/red/tipos").Idioma, import("./instrucciones").Instrucciones> | null;
  export const clave: string;
  // Quién usa los modelos de verdad mientras se desarrolla. En la versión publicada no están.
  export const oidoRemoto: string | null;
  export const normaRemota: string | null;
}
