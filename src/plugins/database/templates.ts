import type { Config } from "./config";

export interface Template {
  id: string;
  label: string;
  description: string;
  folder: string;
  config: Omit<Config, "folder" | "view"> & { view: Config["view"] };
}

const tags = { key: "tags", kind: "etiquetas" as const };
const rating = { key: "puntuacion", kind: "estrellas" as const };

export const templates: Template[] = [
  {
    id: "libros", label: "Libros", description: "Los que tienes en casa, los leídos y los pendientes.", folder: "Libros",
    config: {
      view: "tablero", states: ["Pendiente", "Leyendo", "Leído"],
      fields: [{ key: "autor", kind: "texto" }, { key: "en-casa", kind: "casilla" }, rating, tags],
      colors: { Pendiente: "amarillo", Leyendo: "azul", "Leído": "verde" },
    },
  },
  {
    id: "peliculas", label: "Películas y series", description: "Por ver, a medias y vistas.", folder: "Películas",
    config: {
      view: "tablero", states: ["Por ver", "Viendo", "Vista"],
      fields: [{ key: "director", kind: "texto" }, { key: "año", kind: "número" }, rating, tags],
      colors: { "Por ver": "amarillo", Viendo: "azul", Vista: "verde" },
    },
  },
  {
    id: "tareas", label: "Tareas", description: "Un tablero clásico con fechas.", folder: "Tareas",
    config: {
      view: "tablero", states: ["Sin empezar", "En curso", "Listo"],
      fields: [{ key: "fecha", kind: "fecha" }, tags], colors: {},
    },
  },
  {
    id: "vacia", label: "En blanco", description: "Una tabla para montarla a tu manera.", folder: "Base de datos",
    config: { view: "tabla", states: ["Sin empezar", "En curso", "Listo"], fields: [{ key: "fecha", kind: "fecha" }, tags], colors: {} },
  },
];
