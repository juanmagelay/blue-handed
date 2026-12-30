// Prepara el audio de todo lo que ya está escrito. Se corre con `npm run voces` cada vez que cambia lo que dice alguien
// o cómo habla. No usa internet ni ningún programa aparte: la voz se arma con el mismo código que usa el juego.
import { availableParallelism } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

// El juego importa sus archivos sin la terminación.
registerHooks({
  resolve(pide, contexto, sigue) {
    try {
      return sigue(pide, contexto);
    } catch (error) {
      if (!pide.startsWith(".")) throw error;
      try {
        return sigue(`${pide}.ts`, contexto);
      } catch {
        return sigue(`${pide}/index.ts`, contexto);
      }
    }
  },
});

const GRABADAS = new URL("../src/voz/grabadas/", import.meta.url);
// Dónde está lo de cada idioma, y con qué archivos se dice. El llanto es el mismo para los dos.
const IDIOMAS = {
  es: { donde: GRABADAS, archivos: ["rioplatense.voz"] },
  en: { donde: new URL("en/", GRABADAS), archivos: ["estadounidense.voz", "palabras.dic"] },
};
const leer = (nombre, donde = GRABADAS) => {
  const datos = readFileSync(new URL(nombre, donde));
  return datos.buffer.slice(datos.byteOffset, datos.byteOffset + datos.length);
};

const bajar = (onda, volumen) => onda.map((x) => x * volumen);

if (isMainThread) for (const idioma of Object.keys(IDIOMAS)) await preparar(idioma);
else await decirMiParte();

async function preparar(idioma) {
  const { hablarEn } = await import("../src/textos/index.ts");
  hablarEn(await import(`../src/textos/${idioma}/index.ts`));
  const { frasesFijas } = await import("../src/voz/fijas.ts");
  const { claveDe } = await import("../src/voz/oraciones.ts");
  const { empaquetar, desempaquetar, HZ } = await import("../src/voz/paquete.ts");
  const { habla } = await import(`../src/voz/${idioma}/habla.ts`);
  const { donde } = IDIOMAS[idioma];
  const paquetes = frasesFijas();
  const todas = Object.values(paquetes).flat();
  const cuantos = Math.min(6, Math.max(1, availableParallelism() - 2));
  const partes = Array.from({ length: cuantos }, (_, i) => todas.filter((_, n) => n % cuantos === i));
  const dichas = new Map((await Promise.all(partes.map((frases) => enOtroHilo(idioma, frases)))).flat());

  const llanto = desempaquetar(leer("llanto.paq"));
  let bytes = 0;
  for (const [nombre, frases] of Object.entries(paquetes)) {
    const sonidos = new Map(frases.map(({ quien, oracion }) => [claveDe(quien, oracion), dichas.get(claveDe(quien, oracion))]));
    if (nombre === "pasillo") llorar(sonidos, llanto, HZ);
    const archivo = empaquetar(sonidos);
    writeFileSync(new URL(`${nombre}.paq`, donde), archivo);
    bytes += archivo.length;
    const segundos = [...sonidos.values()].reduce((suma, { onda }) => suma + onda.length / HZ, 0);
    console.log(`${idioma}, ${nombre}: ${sonidos.size} oraciones, ${segundos.toFixed(0)} s, ${(archivo.length / 1024).toFixed(0)} KB`);
  }
  // Con qué manera de hablar se hicieron. Si alguien la cambia y no vuelve a correr esto, un test avisa.
  writeFileSync(new URL("maneras.json", donde), `${JSON.stringify(habla.maneras, null, 2)}\n`);
  console.log(`En total, ${(bytes / 1024 / 1024).toFixed(2)} MB.`);
}

// En el pasillo, Bruno llora entre lo que dice. Los sollozos van más bajos que su voz.
function llorar(sonidos, llanto, hz) {
  const con = [
    ["llora_1", null],
    [null, "llora_2"],
    ["hipo", null],
    [null, "llora_4"],
  ];
  [...sonidos].forEach(([clave, sonido], i) => {
    const [antes, despues] = con[i] ?? [null, null];
    const partes = [
      ...(antes ? [bajar(llanto.abrir(antes).onda, 0.75)] : []),
      sonido.onda,
      ...(despues ? [bajar(llanto.abrir(despues).onda, 0.6)] : []),
    ];
    const espera = antes ? partes[0].length / hz : 0;
    const onda = new Float32Array(partes.reduce((suma, { length }) => suma + length, 0));
    let lugar = 0;
    for (const parte of partes) {
      onda.set(parte, lugar);
      lugar += parte.length;
    }
    sonidos.set(clave, { onda, habla: sonido.habla.map((t) => t + espera) });
  });
}

function enOtroHilo(idioma, frases) {
  return new Promise((listo, falla) => {
    const hilo = new Worker(new URL(import.meta.url), { workerData: { idioma, frases } });
    hilo.once("message", listo);
    hilo.once("error", falla);
  });
}

async function decirMiParte() {
  const { idioma, frases } = workerData;
  const { claveDe } = await import("../src/voz/oraciones.ts");
  const { prepararHabla } = await import("../src/voz/decir.ts");
  const { habla } = await import(`../src/voz/${idioma}/habla.ts`);
  const { donde, archivos } = IDIOMAS[idioma];
  const decir = await prepararHabla(habla, archivos.map((nombre) => leer(nombre, donde)));
  parentPort.postMessage(frases.map(({ quien, oracion }) => [claveDe(quien, oracion), decir(quien, oracion)]));
}
