// Lo completa la configuración de Vite al armar el juego.
declare module "virtual:norma" {
  export const instrucciones: import("./instrucciones").Instrucciones | null;
  export const clave: string;
}
