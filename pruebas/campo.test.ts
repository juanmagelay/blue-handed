import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { moverConFlechas } from "../src/interfaz/caja";
import { crearCampo, type AlContestar } from "../src/interfaz/campo";
import type { IdSugerida } from "../src/reglas/sugeridas";
import { LARGO_MENSAJE, type Idioma } from "../src/red/tipos";
import { hablarEn } from "../src/textos";
import { TEXTOS } from "../src/textos/todos";
import { aPuntos, DEL_AMBIENTE, estilo, estiloEn, medida, REGLAS, type Pantalla } from "./estilos";
import { anchoDe, renglonesDe } from "./letra";
import { pagina, type Elemento } from "./pantalla-de-mentira";

// El campo crece con lo que se escribe, no tapa nada, y cuando se manda vuelve a un renglón.

let al: { [K in keyof AlContestar]: ReturnType<typeof vi.fn<AlContestar[K]>> };

beforeEach(() => {
  hablarEn(TEXTOS.es);
  vi.stubGlobal("document", pagina);
  al = { enviar: vi.fn(), hablar: vi.fn(), sinIa: vi.fn(), lugar: vi.fn(() => 60) };
});

function armar(borrador = "") {
  const campo = crearCampo(borrador, null, al);
  const [renglon] = campo.elementos as unknown as [Elemento];
  const [marco] = renglon.hijos as [Elemento];
  const [entrada] = marco.hijos as [Elemento];
  const escribir = (texto: string) => {
    entrada.value = texto;
    entrada.avisar("input");
  };
  return { campo, renglon, marco, entrada, escribir };
}

describe("lo que hace el campo", () => {
  it("lleva atrás el mismo texto, que es lo que le da el alto", () => {
    const { marco, entrada, escribir } = armar("lo que quedó sin mandar");
    expect([entrada.etiqueta, entrada.getAttribute("rows"), entrada.getAttribute("maxlength")]).toEqual(["textarea", "1", String(LARGO_MENSAJE)]);
    expect(marco.getAttribute("data-texto")).toBe("lo que quedó sin mandar");
    escribir("La levanté por los bordes para que no se manchara más.");
    expect(marco.getAttribute("data-texto")).toBe("La levanté por los bordes para que no se manchara más.");
  });

  it("sabe hasta dónde puede crecer: lo que ya mide más lo que puede subir el diálogo", () => {
    const { campo, marco } = armar();
    marco.offsetHeight = 44;
    campo.acomodar();
    expect(marco.style["--lugar"]).toBe("104px");
    // Cuando creció, el diálogo ya subió: el tope sigue siendo el mismo.
    marco.offsetHeight = 90;
    al.lugar.mockReturnValue(14);
    campo.acomodar();
    expect(marco.style["--lugar"]).toBe("104px");
  });

  it("Enter manda y no baja de renglón", () => {
    const { entrada, escribir } = armar();
    escribir("  no lo vi ");
    entrada.scrollTop = 50;
    expect(entrada.avisar("beforeinput", { inputType: "insertText" })).toBe(false);
    expect(al.enviar).not.toHaveBeenCalled();
    expect(entrada.avisar("beforeinput", { inputType: "insertLineBreak" })).toBe(true);
    expect(al.enviar.mock.calls).toEqual([["no lo vi"]]);
    // En el renglón que queda a la vista se lee el principio.
    expect(entrada.scrollTop).toBe(0);
  });

  it("vacío no manda nada, y lo que se pega queda en un solo párrafo", () => {
    const { entrada, escribir } = armar();
    expect(entrada.avisar("beforeinput", { inputType: "insertLineBreak" })).toBe(true);
    expect(al.enviar).not.toHaveBeenCalled();
    escribir("Tenía las manos \r\n\n en mi hoja.");
    expect(entrada.value).toBe("Tenía las manos en mi hoja.");
  });
});

describe("las flechas", () => {
  // Un renglón mide 30 y el campo suma 10 de aire.
  function conSugerencias(renglones: number) {
    vi.useFakeTimers();
    vi.stubGlobal("getComputedStyle", () => ({ lineHeight: "30px" }));
    const { campo, entrada } = armar("Lo que ya está escrito.");
    const [chat, primera, ultima] = [pagina.createElement("div"), pagina.createElement("button"), pagina.createElement("button")];
    moverConFlechas(chat as unknown as HTMLElement, [primera, ultima] as unknown as HTMLElement[], campo);
    const medidas = Object.assign(entrada, { scrollHeight: Math.max(40, renglones * 30 + 10), selectionStart: 5, selectionEnd: 5 });
    entrada.focus();
    // Lo que hace el navegador con el cursor pasa después de avisar que se tocó la tecla.
    const tocar = (key: string, cursor = medidas.selectionStart) => {
      const frenada = chat.avisar("keydown", { key });
      if (!frenada) medidas.selectionStart = medidas.selectionEnd = cursor;
      vi.runAllTimers();
      return frenada;
    };
    return { entrada, primera, ultima, tocar };
  }
  afterEach(() => void vi.useRealTimers());

  it("con un renglón, arriba y abajo pasan a las sugeridas", () => {
    const { entrada, primera, ultima, tocar } = conSugerencias(1);
    expect(tocar("ArrowUp")).toBe(true);
    expect(pagina.activeElement).toBe(ultima);
    tocar("ArrowDown");
    expect(pagina.activeElement).toBe(entrada);
    tocar("ArrowDown");
    expect(pagina.activeElement).toBe(primera);
  });

  it("con varios, mueven el cursor por el texto y recién en la punta pasan a las sugeridas", () => {
    const { entrada, ultima, tocar } = conSugerencias(3);
    expect(tocar("ArrowUp", 0)).toBe(false);
    expect(pagina.activeElement).toBe(entrada);
    // Ya estaba al principio: el cursor no se movió.
    tocar("ArrowUp");
    expect(pagina.activeElement).toBe(ultima);
  });

  it("a los costados siempre mueven el cursor", () => {
    for (const renglones of [1, 3]) {
      const { entrada, tocar } = conSugerencias(renglones);
      for (const tecla of ["ArrowLeft", "ArrowRight"]) expect(tocar(tecla)).toBe(false);
      expect(pagina.activeElement).toBe(entrada);
    }
  });
});

// ---------- La cuenta de la pantalla entera, mientras se contesta

const MOMENTOS: Record<string, readonly IdSugerida[]> = {
  inicio: ["inicio_yo_no_fui", "inicio_manos_en_mi_hoja", "inicio_fue_bruno"],
  manos: ["manos_lavarme", "manos_frenar", "manos_siempre_tira"],
  huellas: ["huellas_por_los_bordes", "huellas_la_arruino_el", "huellas_no_se"],
  pelea: ["pelea_no_discutimos", "pelea_mi_mama", "pelea_arreglados"],
  frasco: ["frasco_ya_dije_todo", "frasco_seguro_fue_el", "frasco_no_vi"],
  confirmar: ["confirmar_si", "confirmar_no", "confirmar_me_lo_contaron"],
  ultima: ["ultima_fue_bruno", "ultima_fui_yo", "ultima_no_vi_quien"],
};
const loQuePregunta = (idioma: Idioma, momento: string) => {
  const { apertura, preguntas, frasesDeNorma } = TEXTOS[idioma].charla;
  return { inicio: apertura[2], ...preguntas, confirmar: frasesDeNorma.segura, ultima: frasesDeNorma.ultima_pregunta }[momento]!;
};

// Cuánto mide de alto algo que quiere medir eso, contando el aire y el borde.
// Como en el navegador: "*" no alcanza a lo que se agrega con ::after, y ahí el aire y el borde se suman al mínimo y al tope.
function altoDe(p: Pantalla, selector: string, quiere: number, mas: Record<string, string> = {}): number {
  const suyo = estilo(p, ...(selector.includes("::") ? [] : ["*"]), selector);
  const mide = (valor: string) => medida(valor, p, { ...estilo(p, ":root"), ...mas });
  const aparte = suyo["box-sizing"] === "border-box" ? 0 : alrededorDe(p, selector);
  return Math.max(mide(suyo["min-height"]!) + aparte, Math.min((suyo["max-height"] ? mide(suyo["max-height"]) : Infinity) + aparte, quiere));
}
function alrededorDe(p: Pantalla, selector: string): number {
  const { padding, border } = estilo(p, selector);
  return 2 * (medida(padding!.split(" ")[0]!, p) + parseFloat(border!));
}

// Dónde queda cada cosa con ese texto en el campo. Todo se apoya abajo, así que lo que crece empuja para arriba.
function acomodar(p: Pantalla, idioma: Idioma, momento: string, escrito: string) {
  const raiz = estilo(p, ":root");
  const mide = (valor: string, mas: Record<string, string> = {}) => medida(valor, p, { ...raiz, ...mas });
  const letra = mide("var(--letra)");
  const caja = estilo(p, ".caja");
  const relleno = parseFloat(caja["padding-inline"] ?? caja.padding!.split(" ")[1]!);
  const alrededor = 2 * (parseFloat(caja.border!) + parseFloat(caja.padding!));
  const sugerencia = estilo(p, ".sugerencia");
  const letraChica = aPuntos(sugerencia["font-size"]!, p);
  const letraDeAvisos = aPuntos(estilo(p, ".estado")["font-size"]!, p);
  const textos = TEXTOS[idioma];
  const pregunta = loQuePregunta(idioma, momento);
  const opciones = MOMENTOS[momento]!.map((id) => textos.sugeridas[id].juli);
  const avisos = Object.values(textos.interfaz.voz.avisos);

  // A lo ancho: la caja toma lo que pide lo más largo, si hay lugar.
  const anchos = opciones.map((opcion) => anchoDe(opcion, letraChica) + 24);
  const pide = Math.max(anchoDe(pregunta, letra) + 28, anchos.reduce((suma, ancho) => suma + ancho + 8, -8), aPuntos(estilo(p, ".campo").width!, p) + 120, ...avisos.map((aviso) => anchoDe(aviso, letraDeAvisos)));
  const dentro = Math.min(pide, Math.min(p.ancho - 2 * mide("var(--margen)"), mide("var(--ancho)")) - 2 * (parseFloat(caja.border!) + relleno));

  // Las sugerencias pasan al renglón de abajo cuando no entran.
  let deSugerencias = 0;
  let usado = 0;
  let masAlta = 0;
  for (const [i, opcion] of opciones.entries()) {
    const ancho = Math.min(anchos[i]!, dentro);
    if (usado && usado + 8 + ancho > dentro) {
      deSugerencias += masAlta + 8;
      [usado, masAlta] = [0, 0];
    }
    usado += (usado ? 8 : 0) + ancho;
    masAlta = Math.max(masAlta, parseFloat(sugerencia["min-height"]!), renglonesDe(opcion, letraChica, ancho - 24) * letraChica * 1.25 + 8);
  }
  deSugerencias += masAlta;

  const deAvisos = Math.max(...avisos.map((aviso) => renglonesDe(aviso, letraDeAvisos, dentro))) * letraDeAvisos * 1.25;
  const sinCampo = alrededor + deSugerencias + 8 + 8 + deAvisos;
  const dialogo = alrededor + (1 + renglonesDe(pregunta, letra, dentro - 28)) * letra * 1.25;
  const abajo = p.alto - parseFloat(mide("var(--borde)").toString());
  const arribaDelDialogo = (campo: number) => abajo - sinCampo - campo - 8 - dialogo;

  // La cara de Norma está en el fondo, que no se mueve con el texto.
  const fondo = estiloEn(DEL_AMBIENTE, p, ":root");
  const boca = estiloEn(DEL_AMBIENTE, p, ".norma .boca");
  const menton = medida(`var(--fondo-y) + (${boca["--y"]} + 1.8 * ${boca["--h"]}) * var(--punto)`, p, fondo);

  // El texto de atrás da el alto del renglón entero, y el campo se estira hasta ahí si su tope lo deja.
  const entran = dentro - 120 - 2 * (2 + 10);
  const renglon = letra * 1.25;
  const aire = alrededorDe(p, ".campo::after");
  const necesita = renglonesDe(escrito, letra, entran - 6) * renglon + aire;
  const minimo = altoDe(p, ".campo::after", renglon + aire);
  const lugar = { "--lugar": `${Math.round(arribaDelDialogo(minimo) - menton + minimo)}px` };
  const alto = altoDe(p, ".campo::after", necesita, lugar);
  const campo = altoDe(p, ".campo textarea", alto, lugar);
  const boton = altoDe(p, ".enviar", 0);
  return { alto, minimo, campo, boton, renglones: (alto - aire) / renglon, seLeeEntero: necesita <= alto, arriba: arribaDelDialogo(alto), conUno: arribaDelDialogo(minimo), menton };
}

const LARGO = "Estábamos tironeando con Bruno porque no me dejaba apoyar la hoja, entonces después de que nos pusimos de acuerdo y me dejó lugar, él golpeó la mesa y se cayó el acrílico.";
const EL_MAS_LARGO = `${LARGO} Yo lo quise frenar con las manos, y después levanté la hoja de Bruno por los bordes para salvarla.`.slice(0, LARGO_MENSAJE);

const pantalla = (ancho: number, alto: number, puntos = 2): Pantalla => ({ ancho, alto, letra: 16, puntos });
const COMPUTADORAS_Y_TABLETAS = [
  [1280, 650], [1366, 768], [1440, 900], [1536, 730], [1920, 950],
  // Tabletas, paradas y acostadas, con las barras del navegador a la vista.
  [600, 880], [744, 1059], [1133, 670], [810, 1006], [1080, 736], [820, 1106], [1180, 746], [800, 1200], [1280, 720], [1032, 1302], [1376, 958],
  // Con la pantalla dividida entre dos aplicaciones.
  [590, 746], [694, 746], [981, 958],
] as const;
// Los celulares, con las barras del navegador a la vista.
const PARADOS = [[360, 640], [375, 667], [390, 664], [390, 844], [412, 780], [430, 932]] as const;
const IDIOMAS = ["es", "en"] as const;
const enCadaMomento = (hacer: (idioma: Idioma, momento: string) => void) => {
  for (const idioma of IDIOMAS) for (const momento of Object.keys(MOMENTOS)) hacer(idioma, momento);
};

describe("en el renglón, con los botones", () => {
  const TODAS = [...COMPUTADORAS_Y_TABLETAS, ...PARADOS, [390, 675], [320, 568], [667, 375], [844, 390], [932, 430]] as const;
  it.each(TODAS)("en %i x %i, vacío o con poco mide lo mismo que ellos, y cuando crece el piso sigue siendo el mismo", (ancho, alto) => {
    // La pregunta más larga, que deja el menor lugar, y la más corta.
    for (const momento of ["inicio", "confirmar"]) {
      const con = (texto: string) => acomodar(pantalla(ancho, alto), "es", momento, texto);
      for (const poco of ["", "no fui yo"]) {
        const { boton, ...quedo } = con(poco);
        expect(quedo, `${momento}, "${poco}"`).toMatchObject({ alto: boton, campo: boton });
      }
      // Los botones se apoyan en el piso del renglón. Si el campo mide menos que el renglón, queda en el aire.
      const mucho = con(EL_MAS_LARGO);
      expect(mucho.campo, momento).toBeCloseTo(mucho.alto, 5);
      expect(mucho.alto, momento).toBeGreaterThan(mucho.boton);
    }
    expect(estilo(pantalla(ancho, alto), ".escribir")["align-items"]).toBe("end");
  });

  it("tampoco cambia en ninguna otra pantalla, ni con la letra más grande", () => {
    // Los estilos cambian en ciertos anchos y altos. Se prueba justo antes, justo ahí y justo después de cada uno.
    const cortes = (que: string) => {
      const donde = REGLAS.flatMap(({ condiciones }) => condiciones.flatMap((una) => [...una.matchAll(new RegExp(`\\((?:min|max)-${que}: ([^)]+)\\)`, "g"))].map(([, cuanto]) => aPuntos(cuanto!, pantalla(0, 0)))));
      return [...new Set(donde.flatMap((corte) => [Math.floor(corte) - 1, Math.round(corte), Math.ceil(corte) + 1]))];
    };
    const [anchos, altos] = [[280, ...cortes("width"), 2560], [300, ...cortes("height"), 1400]];
    expect(Math.min(anchos.length, altos.length)).toBeGreaterThan(8);
    const mal: string[] = [];
    for (const ancho of anchos)
      for (const alto of altos)
        for (const puntos of [1, 2])
          for (const letra of [16, 32]) {
            const p = { ancho, alto, puntos, letra };
            const renglon = 1.25 * medida("var(--letra)", p);
            const aire = alrededorDe(p, ".campo::after");
            const [uno, muchos] = [1, 20].map((renglones) => altoDe(p, ".campo::after", renglones * renglon + aire));
            const boton = altoDe(p, ".enviar", 0);
            const parejo = (a: number, b: number) => Math.abs(a - b) < 0.01;
            if (![uno!, altoDe(p, ".campo textarea", uno!), altoDe(p, ".microfono", 0), renglon + aire].every((mide) => parejo(mide, boton)) || !parejo(altoDe(p, ".campo textarea", muchos!), muchos!) || muchos! <= boton)
              mal.push(`${ancho} x ${alto}, ${puntos}, ${letra}`);
          }
    expect(mal).toEqual([]);
  });

  it("con un renglón, el texto queda justo en el medio", () => {
    for (const [ancho, alto] of TODAS) {
      const p = pantalla(ancho, alto);
      expect(alrededorDe(p, ".campo textarea") + 1.25 * medida("var(--letra)", p), `${ancho}`).toBeCloseTo(altoDe(p, ".enviar", 0), 5);
    }
  });
});

describe("hasta dónde crece", () => {
  it.each(COMPUTADORAS_Y_TABLETAS)("en %i x %i, un mensaje largo se lee entero y nada toca la cara de Norma", (ancho, alto) => {
    enCadaMomento((idioma, momento) => {
      const con = (texto: string) => acomodar(pantalla(ancho, alto), idioma, momento, texto);
      expect(con("no fui yo").alto, momento).toBe(con("").minimo);
      expect(con(LARGO).seLeeEntero, `${idioma}, ${momento}`).toBe(true);
      for (const texto of [LARGO, EL_MAS_LARGO]) expect(con(texto).arriba, `${idioma}, ${momento}`).toBeGreaterThanOrEqual(con(texto).menton - 1);
    });
  });

  it.each(PARADOS)("en un celular de %i x %i se ve mucho más que un renglón, y se frena antes de la cara de Norma", (ancho, alto) => {
    enCadaMomento((idioma, momento) => {
      const { renglones, arriba, menton, conUno } = acomodar(pantalla(ancho, alto), idioma, momento, LARGO);
      expect(renglones, `${idioma}, ${momento}`).toBeGreaterThanOrEqual(2.5);
      // Si el lugar no alcanza ni para lo mínimo, sube hasta un renglón y medio más que siempre.
      expect(arriba, `${idioma}, ${momento}`).toBeGreaterThanOrEqual(Math.min(menton - 1, conUno - 1.5 * 27.5 - 1));
      // Y nunca llega a los indicadores.
      expect(arriba, `${idioma}, ${momento}`).toBeGreaterThan(70);
    });
  });

  it("en un celular acostado o muy chico crece solo lo mínimo", () => {
    for (const [ancho, alto] of [[320, 568], [667, 375], [844, 390], [932, 430]] as const)
      enCadaMomento((idioma, momento) => expect(acomodar(pantalla(ancho, alto), idioma, momento, EL_MAS_LARGO).renglones, `${ancho}, ${idioma}, ${momento}`).toBeLessThanOrEqual(ancho === 320 ? 4 : 2.5));
  });

  it("lo que no entra se desplaza adentro, y el campo no se puede estirar a mano", () => {
    const suyo = estilo(pantalla(390, 844), ".campo textarea");
    expect(suyo).toMatchObject({ overflow: "hidden auto", resize: "none", "overscroll-behavior": "contain" });
    // El texto de atrás mide igual que el campo. Si no, el alto sería el de otro texto.
    const atras = estilo(pantalla(390, 844), ".campo::after");
    for (const cual of ["grid-area", "min-height", "max-height", "padding", "border", "white-space", "overflow-wrap"]) expect(atras[cual], cual).toBe(suyo[cual]);
    expect(atras).toMatchObject({ content: 'attr(data-texto) " "', visibility: "hidden" });
  });

  it("mientras Norma piensa, vuelve a un renglón", () => {
    expect(estilo(pantalla(390, 844), ".en-espera .campo::after")).toEqual({ content: '" "' });
    expect(estilo(pantalla(390, 844), ".en-espera .campo textarea")).toEqual({ overflow: "hidden" });
  });
});
