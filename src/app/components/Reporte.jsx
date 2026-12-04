"use client";

import { useEffect, useState } from "react";
import Buscando, { useMarcaBusqueda } from "./Buscando";
import styles from "./Reporte.module.css";

function formatFecha(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date
    .toLocaleString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    })
    .replace(" AM", " a.m.")
    .replace(" PM", " p.m.");
}

function cellValue(column, row) {
  if (column === "fecha") return formatFecha(row.fecha);
  const value = row[column];
  if (value === null || value === undefined || value === "") return "";
  return String(value);
}

function useLista({ endpoint, inventarioId }) {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const espera = useMarcaBusqueda();

  useEffect(() => {
    setDraft("");
    setQuery("");
    setPage(1);
  }, [inventarioId]);

  useEffect(() => {
    const controller = new AbortController();

    if (!inventarioId) {
      setRows([]);
      setTotal(0);
      setLoading(false);
      espera.cerrar();
      return undefined;
    }
    const cancelado = { current: false };
    const cerrarAviso = espera.preparar(cancelado);

    async function load() {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({
        q: query,
        page: String(page),
        pageSize: String(pageSize),
        inventario: String(inventarioId),
      });

      try {
        const response = await fetch(`${endpoint}?${params}`, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "No se pudo consultar el reporte");
        }
        setRows(data.rows);
        setTotal(data.total);
        if (data.page !== page) setPage(data.page);
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Error de consulta");
      } finally {
        cerrarAviso(true);
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => {
      cancelado.current = true;
      controller.abort();
      cerrarAviso(false);
    };
  }, [endpoint, query, page, pageSize, inventarioId, espera.tick, espera.preparar, espera.cerrar]);

  const pageCount = Math.max(1, Math.ceil((total || 0) / pageSize));
  const from = !total ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total || 0);

  function buscar(event) {
    event.preventDefault();
    espera.marcar();
    setPage(1);
    setQuery(draft.trim());
  }

  async function descargar(filename) {
    setDownloading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        q: query,
        format: "xlsx",
        inventario: String(inventarioId || ""),
      });
      const response = await fetch(`${endpoint}?${params}`);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo descargar el Excel");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo descargar el Excel");
    } finally {
      setDownloading(false);
    }
  }

  return {
    draft,
    setDraft,
    page,
    setPage,
    pageSize,
    setPageSize,
    rows,
    total,
    loading,
    downloading,
    error,
    pageCount,
    from,
    to,
    buscar,
    descargar,
    abierta: espera.abierta,
  };
}

const ROJOS = [
  { key: "captura_id", label: "ID" },
  { key: "serial", label: "Serial" },
  { key: "material", label: "Material" },
  { key: "material_description", label: "Descripción" },
  { key: "cantidad", label: "Cantidad" },
  { key: "ubicacion", label: "Ubicación" },
  { key: "rack", label: "Rack" },
  { key: "planta", label: "Planta" },
  { key: "emp_nombre", label: "Empleado" },
  { key: "fecha", label: "Fecha" },
];

const FALTANTES = [
  { key: "storage_unit", label: "Serial" },
  { key: "material", label: "Material" },
  { key: "material_description", label: "Descripción" },
  { key: "stock", label: "Cantidad" },
  { key: "storage_location", label: "Ubicación" },
  { key: "unidad_medida", label: "Unidad" },
  { key: "special_stock", label: "Stock especial" },
];

function numero(total) {
  if (total === null) return "–";
  return total.toLocaleString("es-MX");
}

export default function Reporte() {
  const [inventarios, setInventarios] = useState([]);
  const [inventarioId, setInventarioId] = useState("");
  const [vista, setVista] = useState("rojos");
  const rojos = useLista({ endpoint: "/api/reporte/rojos", inventarioId });
  const faltantes = useLista({
    endpoint: "/api/reporte/faltantes",
    inventarioId,
  });
  const activo = vista === "rojos" ? rojos : faltantes;
  const columns = vista === "rojos" ? ROJOS : FALTANTES;
  const rowKey = vista === "rojos" ? "captura_id" : "material_id";
  const filename = vista === "rojos" ? "rojos.xlsx" : "faltan-de-capturar.xlsx";

  useEffect(() => {
    let active = true;
    fetch("/api/inventarios")
      .then((response) => response.json())
      .then((data) => {
        if (!active) return;
        const lista = data.inventarios || [];
        setInventarios(lista);
        const elegido = lista.find((item) => item.activo) || lista[0];
        setInventarioId(elegido ? String(elegido.inventario_id) : "");
      })
      .catch(() => {
        if (active) setInventarios([]);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className={styles.screen}>
      <div className={styles.head}>
        <h1>Reporte</h1>
        <select
          aria-label="Inventario"
          value={inventarioId}
          onChange={(event) => setInventarioId(event.target.value)}
        >
          {inventarios.length === 0 ? (
            <option value="">Sin inventarios</option>
          ) : null}
          {inventarios.map((item) => (
            <option key={item.inventario_id} value={item.inventario_id}>
              {item.nombre}
              {item.activo ? " (activo)" : ""}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.choices} role="group" aria-label="Tipo de reporte">
        <button
          type="button"
          className={`${styles.choice} ${styles.rojo} ${vista === "rojos" ? styles.choiceOn : ""}`}
          aria-pressed={vista === "rojos"}
          onClick={() => setVista("rojos")}
        >
          <span className={styles.mark}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12 2 1 21h22L12 2zm1 15h-2v-2h2v2zm0-4h-2V8h2v5z"
              />
            </svg>
          </span>
          <span className={styles.choiceText}>
            <strong>Rojos</strong>
            <span>Serial obsoleto</span>
          </span>
          <span className={styles.count}>{numero(rojos.total)}</span>
        </button>
        <button
          type="button"
          className={`${styles.choice} ${styles.falta} ${vista === "faltantes" ? styles.choiceOn : ""}`}
          aria-pressed={vista === "faltantes"}
          onClick={() => setVista("faltantes")}
        >
          <span className={styles.mark}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm7 16H5V5h2v3h10V5h2v14z"
              />
            </svg>
          </span>
          <span className={styles.choiceText}>
            <strong>Por capturar</strong>
            <span>En la foto, sin captura</span>
          </span>
          <span className={styles.count}>{numero(faltantes.total)}</span>
        </button>
      </div>

      <form className={styles.bar} onSubmit={activo.buscar}>
        <input
          type="search"
          value={activo.draft}
          aria-label={vista === "rojos" ? "Buscar rojos" : "Buscar por capturar"}
          placeholder="Buscar"
          onChange={(event) => activo.setDraft(event.target.value)}
        />
        <button type="submit">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
            />
          </svg>
          Buscar
        </button>
        <button
          type="button"
          className={styles.excel}
          onClick={() => activo.descargar(filename)}
          disabled={activo.downloading || !inventarioId || !activo.total}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M5 20h14v-2H5v2zM11 4v8.17L8.41 9.59 7 11l5 5 5-5-1.41-1.41L13 12.17V4h-2z"
            />
          </svg>
          {activo.downloading ? "Descargando..." : "Descargar Excel"}
        </button>
      </form>

      {activo.error ? <p className={styles.error}>{activo.error}</p> : null}

      <div
        className={`${styles.sheet} ${vista === "rojos" ? styles.rojoSheet : styles.faltaSheet}`}
      >
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {activo.rows.map((row) => (
              <tr key={row[rowKey]}>
                {columns.map((column) => (
                  <td key={column.key}>{cellValue(column.key, row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!activo.error && !activo.loading && activo.rows.length === 0 ? (
        <p className={styles.note}>
          {vista === "rojos" ? "Sin rojos." : "Nada por capturar."}
        </p>
      ) : null}
      {activo.loading ? <p className={styles.note}>Cargando...</p> : null}

      <div className={styles.foot}>
        <label>
          Filas
          <select
            value={activo.pageSize}
            onChange={(event) => {
              activo.setPage(1);
              activo.setPageSize(Number(event.target.value));
            }}
          >
            <option value={10}>10</option>
            <option value={30}>30</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </label>
        <span>
          {activo.from.toLocaleString("es-MX")}–{activo.to.toLocaleString("es-MX")} de{" "}
          {numero(activo.total)}
        </span>
        <div className={styles.pages}>
          <button
            type="button"
            onClick={() => activo.setPage((current) => Math.max(1, current - 1))}
            disabled={activo.page <= 1 || activo.loading}
            aria-label="Página anterior"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() =>
              activo.setPage((current) => Math.min(activo.pageCount, current + 1))
            }
            disabled={activo.page >= activo.pageCount || activo.loading}
            aria-label="Página siguiente"
          >
            ›
          </button>
        </div>
      </div>
      <Buscando abierto={rojos.abierta || faltantes.abierta} />
    </section>
  );
}
