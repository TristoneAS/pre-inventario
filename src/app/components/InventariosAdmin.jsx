"use client";

import { useEffect, useState } from "react";
import styles from "../page.module.css";

function fecha(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function InventariosAdmin({ onChange }) {
  const [nombre, setNombre] = useState("");
  const [inventarios, setInventarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [confirmar, setConfirmar] = useState(null);
  const [editar, setEditar] = useState(null);

  async function cargar() {
    const response = await fetch("/api/inventarios");
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "No se pudieron consultar los inventarios");
    }
    setInventarios(data.inventarios);
    const activo = data.inventarios.find((item) => item.activo) || null;
    onChange?.(activo);
  }

  useEffect(() => {
    let active = true;
    cargar()
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function crear(event) {
    event.preventDefault();
    setError("");
    setSaving("crear");
    try {
      const response = await fetch("/api/inventarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "No se pudo crear el inventario");
      }
      setNombre("");
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving("");
    }
  }

  useEffect(() => {
    if (!confirmar && !editar) return undefined;
    function onKey(event) {
      if (event.key === "Escape" && !saving) {
        setConfirmar(null);
        setEditar(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmar, editar, saving]);

  async function activar(inventarioId) {
    setError("");
    setSaving("activar");
    try {
      const response = await fetch("/api/inventarios/activo", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inventario_id: inventarioId }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "No se pudo activar el inventario");
      }
      await cargar();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSaving("");
    }
  }

  async function eliminar(inventarioId) {
    setError("");
    setSaving("eliminar");
    try {
      const response = await fetch(`/api/inventarios/${inventarioId}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "No se pudo eliminar el inventario");
      }
      await cargar();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSaving("");
    }
  }

  function abrirEditar(item) {
    setError("");
    setConfirmar(null);
    setEditar({ inventario: item, nombre: item.nombre });
  }

  async function guardarEdicion(event) {
    event.preventDefault();
    if (!editar) return;
    setError("");
    setSaving("editar");
    try {
      const response = await fetch(`/api/inventarios/${editar.inventario.inventario_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: editar.nombre }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "No se pudo editar el inventario");
      }
      setEditar(null);
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving("");
    }
  }

  async function aceptar() {
    if (!confirmar) return;
    const ok =
      confirmar.tipo === "eliminar"
        ? await eliminar(confirmar.inventario.inventario_id)
        : await activar(confirmar.inventario.inventario_id);
    if (ok) setConfirmar(null);
  }

  return (
    <section className={styles.inventarios}>
      <h1>Inventarios</h1>

      <form className={styles.inventarioCrear} onSubmit={crear}>
        <input
          value={nombre}
          aria-label="Nombre del inventario"
          placeholder="Nombre del inventario"
          onChange={(event) => setNombre(event.target.value)}
          disabled={Boolean(saving)}
          maxLength={80}
        />
        <button type="submit" disabled={Boolean(saving) || nombre.trim().length < 3}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
          </svg>
          {saving === "crear" ? "Creando..." : "Crear inventario"}
        </button>
      </form>

      {error && !confirmar && !editar ? (
        <p className={styles.activoBannerOff}>{error}</p>
      ) : null}
      {loading ? <p className={styles.inventarioVacio}>Cargando...</p> : null}
      {!loading && inventarios.length === 0 ? (
        <p className={styles.inventarioVacio}>No hay inventarios.</p>
      ) : null}

      {inventarios.length > 0 && (
        <div className={styles.inventarioTablaWrap}>
          <table className={styles.inventarioTabla}>
            <thead>
              <tr>
                <th>Inventario</th>
                <th>Fecha</th>
                <th>Capturas</th>
                <th>Foto</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {inventarios.map((item) => (
                <tr
                  key={item.inventario_id}
                  className={item.activo ? styles.inventarioFilaActiva : undefined}
                >
                  <td>{item.nombre}</td>
                  <td>{fecha(item.creado_en)}</td>
                  <td>{item.capturas.toLocaleString("es-MX")}</td>
                  <td>
                    {item.materiales > 0
                      ? item.materiales.toLocaleString("es-MX")
                      : "Sin foto"}
                  </td>
                  <td>
                    <div className={styles.inventarioAcciones}>
                      {item.activo ? (
                        <span className={styles.iconoActivo} title="Activo">
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="currentColor"
                              d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"
                            />
                          </svg>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={styles.iconoAccion}
                          aria-label={`Activar ${item.nombre}`}
                          title="Activar"
                          onClick={() =>
                            setConfirmar({ tipo: "activar", inventario: item })
                          }
                          disabled={Boolean(saving)}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="currentColor"
                              d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"
                            />
                          </svg>
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.iconoAccion}
                        aria-label={`Editar ${item.nombre}`}
                        title="Editar"
                        onClick={() => abrirEditar(item)}
                        disabled={Boolean(saving)}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="currentColor"
                            d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"
                          />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className={`${styles.iconoAccion} ${styles.iconoEliminar}`}
                        aria-label={`Eliminar ${item.nombre}`}
                        title="Eliminar"
                        onClick={() =>
                          setConfirmar({ tipo: "eliminar", inventario: item })
                        }
                        disabled={Boolean(saving)}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="currentColor"
                            d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"
                          />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editar && (
        <div
          className={styles.overlay}
          onClick={() => {
            if (!saving) setEditar(null);
          }}
        >
          <form
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventario-editar-title"
            onSubmit={guardarEdicion}
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="inventario-editar-title">Editar inventario</h2>
            <input
              className={styles.dialogInput}
              value={editar.nombre}
              aria-label="Nombre del inventario"
              maxLength={80}
              autoFocus
              disabled={Boolean(saving)}
              onChange={(event) =>
                setEditar((current) =>
                  current ? { ...current, nombre: event.target.value } : current,
                )
              }
            />
            {error ? <p className={styles.activoBannerOff}>{error}</p> : null}
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.confirmCancel}
                onClick={() => setEditar(null)}
                disabled={Boolean(saving)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={styles.confirmOk}
                disabled={Boolean(saving) || editar.nombre.trim().length < 3}
              >
                {saving === "editar" ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmar && (
        <div
          className={styles.overlay}
          onClick={() => {
            if (!saving) setConfirmar(null);
          }}
        >
          <div
            className={
              confirmar.tipo === "eliminar"
                ? `${styles.dialog} ${styles.dialogDanger}`
                : styles.dialog
            }
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventario-confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="inventario-confirm-title">
              {confirmar.tipo === "eliminar" ? "Eliminar inventario" : "Activar inventario"}
            </h2>
            <p>
              {confirmar.tipo === "eliminar"
                ? `¿Estás seguro que quieres eliminar el inventario ${confirmar.inventario.nombre}?`
                : `¿Estás seguro que quieres activar el inventario ${confirmar.inventario.nombre}?`}
            </p>
            {error ? <p className={styles.activoBannerOff}>{error}</p> : null}
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.confirmCancel}
                onClick={() => setConfirmar(null)}
                disabled={Boolean(saving)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={
                  confirmar.tipo === "eliminar" ? styles.confirmDanger : styles.confirmOk
                }
                onClick={aceptar}
                disabled={Boolean(saving)}
              >
                {saving === "eliminar"
                  ? "Eliminando..."
                  : saving === "activar"
                    ? "Activando..."
                    : confirmar.tipo === "eliminar"
                      ? "Eliminar"
                      : "Activar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
