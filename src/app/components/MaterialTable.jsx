"use client";

import { useEffect, useState } from "react";
import Buscando, { useMarcaBusqueda } from "./Buscando";
import styles from "./MaterialTable.module.css";

const COLUMNS = [
  "material_id",
  "material",
  "material_description",
  "stock",
  "unidad_medida",
  "storage_location",
  "storage_unit",
  "special_stock",
].map((key) => ({ key, label: key.replaceAll("_", " ") }));

function cellValue(value) {
  if (value === null || value === undefined || value === "") return "";
  return String(value);
}

export default function MaterialTable({ inventario }) {
  const inventarioId = inventario?.inventario_id ? String(inventario.inventario_id) : "";
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const espera = useMarcaBusqueda();

  useEffect(() => {
    if (!inventarioId) {
      setRows([]);
      setTotal(0);
      setLoading(false);
      espera.cerrar();
      return undefined;
    }
    const controller = new AbortController();
    const cancelado = { current: false };
    const cerrarAviso = espera.preparar(cancelado);

    async function load() {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({
        q: query,
        page: String(page),
        pageSize: String(pageSize),
        inventario: inventarioId,
      });

      try {
        const response = await fetch(`/api/material?${params}`, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "No se pudo consultar material");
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
  }, [query, page, pageSize, inventarioId, espera.tick, espera.preparar, espera.cerrar]);

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  function buscar(event) {
    event.preventDefault();
    espera.marcar();
    setPage(1);
    setQuery(draft.trim());
  }

  async function descargar() {
    setDownloading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        q: query,
        format: "xlsx",
        inventario: inventarioId,
      });
      const response = await fetch(`/api/material?${params}`);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo descargar el Excel");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "foto.xlsx";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo descargar el Excel");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className={styles.card}>
      <form className={styles.searchRow} onSubmit={buscar}>
        <input
          type="search"
          value={draft}
          aria-label="Buscar en la foto"
          placeholder="Buscar"
          onChange={(event) => setDraft(event.target.value)}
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
          onClick={descargar}
          disabled={downloading || !inventarioId || total === 0}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M5 20h14v-2H5v2zM11 4v8.17L8.41 9.59 7 11l5 5 5-5-1.41-1.41L13 12.17V4h-2z"
            />
          </svg>
          {downloading ? "Descargando..." : "Descargar Excel"}
        </button>
      </form>

      {error ? <p className={styles.message}>{error}</p> : null}

      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              {COLUMNS.map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.material_id}>
                {COLUMNS.map((column) => (
                  <td key={column.key}>{cellValue(row[column.key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!error && !loading && rows.length === 0 ? (
        <p className={styles.empty}>Sin registros.</p>
      ) : null}
      {loading ? <p className={styles.empty}>Cargando...</p> : null}

      <div className={styles.pager}>
        <label>
          Filas
          <select
            value={pageSize}
            onChange={(event) => {
              setPage(1);
              setPageSize(Number(event.target.value));
            }}
          >
            <option value={10}>10</option>
            <option value={30}>30</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </label>
        <span>
          {from.toLocaleString("es-MX")}–{to.toLocaleString("es-MX")} de{" "}
          {total.toLocaleString("es-MX")}
        </span>
        <div className={styles.pages}>
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1 || loading}
            aria-label="Página anterior"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() =>
              setPage((current) => Math.min(pageCount, current + 1))
            }
            disabled={page >= pageCount || loading}
            aria-label="Página siguiente"
          >
            ›
          </button>
        </div>
      </div>
      <Buscando abierto={espera.abierta} />
    </section>
  );
}
