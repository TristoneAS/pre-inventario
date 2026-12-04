"use client";

import { useEffect, useRef, useState } from "react";
import AuditarInventario from "./AuditarInventario";
import CapturaTable from "./CapturaTable";
import Reporte from "./Reporte";
import CapturarInventario from "./CapturarInventario";
import Login from "./Login";
import InventariosAdmin from "./InventariosAdmin";
import MaterialTable from "./MaterialTable";
import styles from "../page.module.css";

const SESSION_KEY = "preinventario_user";

function nombreSesion(user) {
  const nombre = String(user?.emp_nombre || user?.emp_alias || "").trim();
  const id = user?.emp_id ? String(user.emp_id) : "";
  const turno = String(user?.emp_turno || "").trim();
  const partes = [];
  if (id) partes.push(`Empleado ${id}`);
  if (nombre) partes.push(nombre);
  if (turno) partes.push(`Turno ${turno}`);
  return (partes.join(" - ") || "Empleado").toLocaleUpperCase("es-MX");
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const NAV_ICONS = {
  inicio:
    "M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z",
  capturar:
    "M13 7h-2v4H7v2h4v4h2v-4h4v-2h-4V7zm-1-5C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z",
  auditar:
    "M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
  consulta:
    "M3 5v14h18V5H3zm4 2v2H5V7h2zm-2 6v-2h2v2H5zm0 2h2v2H5v-2zm14 2H9v-2h10v2zm0-4H9v-2h10v2zm0-4H9V7h10v2z",
  cargar: "M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5z",
  reporte:
    "M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z",
  inventarios:
    "M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM5 8V6h14v2H5z",
};

function NavIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24">
      <path fill="currentColor" d={NAV_ICONS[name]} />
    </svg>
  );
}

export default function Home() {
  const [mb52Loading, setMb52Loading] = useState(false);
  const [zlx03Loading, setZlx03Loading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [mb52Loaded, setMb52Loaded] = useState(false);
  const [zlx03Loaded, setZlx03Loaded] = useState(false);
  const [cargasReady, setCargasReady] = useState(false);
  const [mb52Status, setMb52Status] = useState("");
  const [zlx03Status, setZlx03Status] = useState("");
  const [materialReload, setMaterialReload] = useState(0);
  const [modal, setModal] = useState(null);
  const [confirmarFoto, setConfirmarFoto] = useState(null);
  const acceptProgress = useRef(false);
  const [view, setView] = useState("inicio");
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [sessionReady, setSessionReady] = useState(false);
  const busy = mb52Loading || zlx03Loading || cleaning;
  const canAudit =
    Boolean(user?.isAdmin) ||
    user?.permissions?.includes("audit") ||
    Number(user?.acc_inventario) === 2 ||
    Number(user?.acc_inventario) === 3;
  const canAdmin = Boolean(user?.isAdmin);
  const [activo, setActivo] = useState(null);
  const [activoListo, setActivoListo] = useState(false);

  useEffect(() => {
    let active = true;

    async function restore() {
      let stored = null;
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (raw) stored = JSON.parse(raw);
      } catch {
        sessionStorage.removeItem(SESSION_KEY);
      }

      let adminUser = null;
      try {
        const response = await fetch("/api/auth/session");
        const data = await response.json();
        if (data.admin && data.empleado) adminUser = data.empleado;
      } catch {
        adminUser = null;
      }

      if (!active) return;

      if (stored?.isAdmin && !adminUser) {
        sessionStorage.removeItem(SESSION_KEY);
        setUser(null);
      } else if (adminUser) {
        const next = { ...adminUser, ...(stored?.isAdmin ? stored : {}), isAdmin: true };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
        setUser(next);
      } else if (stored) {
        const next = { ...stored, isAdmin: false };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
        setUser(next);
      }
      setSessionReady(true);
    }

    restore();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let vigente = true;
    setActivoListo(false);
    fetch("/api/inventarios/activo")
      .then((response) => response.json())
      .then((data) => {
        if (vigente) setActivo(data.inventario || null);
      })
      .catch(() => {
        if (vigente) setActivo(null);
      })
      .finally(() => {
        if (vigente) setActivoListo(true);
      });
    return () => {
      vigente = false;
    };
  }, [user, view]);

  useEffect(() => {
    const vistasAdmin = ["consulta", "cargar", "reporte", "inventarios"];
    if (!canAdmin && vistasAdmin.includes(view)) {
      setView("inicio");
    }
  }, [canAdmin, view]);

  useEffect(() => {
    if (!canAdmin) return undefined;
    let active = true;

    setCargasReady(false);
    fetch("/api/cargas")
      .then((response) => response.json())
      .then((data) => {
        if (!active) return;
        setMb52Loaded(Boolean(data.MB52));
        setZlx03Loaded(Boolean(data.ZLX03));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCargasReady(true);
      });

    return () => {
      active = false;
    };
  }, [canAdmin, activo?.inventario_id]);

  useEffect(() => {
    if (!modal?.origen) return undefined;
    let active = true;

    async function poll() {
      try {
        const response = await fetch(`/api/progreso?origen=${modal.origen}`);
        const data = await response.json();
        if (!active || !response.ok || !acceptProgress.current) return;
        setModal((current) =>
          current
            ? {
                ...current,
                percent: Number(data.percent) || 0,
                label: data.label || current.label,
              }
            : current,
        );
      } catch {
        // El siguiente intento vuelve a leer el avance.
      }
    }

    const timer = setInterval(poll, 400);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [modal?.origen]);

  useEffect(() => {
    if (!confirmarFoto) return undefined;
    function onKey(event) {
      if (event.key === "Escape") setConfirmarFoto(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmarFoto]);

  function aceptarFoto() {
    const accion = confirmarFoto;
    setConfirmarFoto(null);
    if (accion === "MB52") {
      subir("MB52", "/api/consultaMB52", setMb52Loading, setMb52Loaded, setMb52Status);
    } else if (accion === "ZLX03") {
      subir("ZLX03", "/api/consultaZLX03", setZlx03Loading, setZlx03Loaded, setZlx03Status);
    } else if (accion === "limpiar") {
      limpiarFoto();
    }
  }

  async function subir(origen, url, setLoading, setLoaded, setStatus) {
    setLoading(true);
    setStatus("");
    acceptProgress.current = false;
    setModal({
      origen,
      title: "Cargando foto",
      percent: 0,
      label: "Cargando...",
    });

    try {
      await fetch(`/api/progreso?origen=${origen}`, { method: "DELETE" });
      acceptProgress.current = true;
      const response = await fetch(url, { method: "POST" });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data.alreadyLoaded) setLoaded(true);
        setStatus(data.error || `Error al consultar ${origen} (${response.status})`);
        return;
      }

      setLoaded(true);
      setModal((current) =>
        current ? { ...current, percent: 100, label: "Listo" } : current,
      );
      const inserted = Number(data.inserted) || 0;
      const partial = data.truncated ? " La consulta llegó incompleta." : "";
      setStatus(`Listo: ${inserted.toLocaleString("es-MX")} registros.${partial}`);
      setMaterialReload((current) => current + 1);
      await wait(500);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : `No se pudo consultar ${origen}`);
    } finally {
      acceptProgress.current = false;
      setModal(null);
      setLoading(false);
    }
  }

  async function limpiarFoto() {
    setCleaning(true);
    acceptProgress.current = false;
    setModal({
      origen: "limpiar",
      title: "Limpiando foto",
      percent: 10,
      label: "Limpiando...",
    });

    try {
      await fetch("/api/progreso?origen=limpiar", { method: "DELETE" });
      acceptProgress.current = true;
      const response = await fetch("/api/material/limpiar", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMb52Status(data.error || "No se pudo limpiar material");
        return;
      }

      setMb52Loaded(false);
      setZlx03Loaded(false);
      setMb52Status("");
      setZlx03Status("");
      setMaterialReload((current) => current + 1);
      setModal((current) =>
        current
          ? { ...current, percent: 100, label: "Listo" }
          : current,
      );
      await wait(400);
    } catch (error) {
      setMb52Status(
        error instanceof Error ? error.message : "No se pudo limpiar material",
      );
    } finally {
      acceptProgress.current = false;
      setModal(null);
      setCleaning(false);
    }
  }

  const menu = [
    { id: "inicio", label: "Menu" },
    { id: "capturar", label: "Capturar" },
    { id: "auditar", label: "Auditar", audit: true },
    { id: "inventarios", label: "Inventarios", admin: true },
    { id: "cargar", label: "Cargar foto", admin: true },
    { id: "consulta", label: "Consulta Capturas", admin: true },
    { id: "reporte", label: "Reporte", admin: true },
  ];
  const navegacion = menu.filter((item) => !item.admin);
  const administracion = menu.filter((item) => item.admin);

  function botonMenu(item) {
    return (
      <button
        key={item.id}
        type="button"
        className={
          `${styles.navButton} ${
            view === item.id ? styles.navButtonActive : ""
          } ${item.audit && !canAudit ? styles.navButtonDisabled : ""}`
        }
        onClick={() => {
          if (item.admin && !canAdmin) return;
          if (!item.audit || canAudit) abrirVista(item.id);
        }}
        disabled={item.audit && !canAudit}
        title={
          item.audit && !canAudit
            ? "No tiene permiso para acceder a esta función"
            : ""
        }
      >
        <span className={styles.navIcon} aria-hidden="true">
          <NavIcon name={item.id} />
        </span>
        {item.label}
      </button>
    );
  }

  function entrar(empleado) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(empleado));
    setUser(empleado);
    setView("inicio");
    setMenuOpen(false);
  }

  function abrirVista(id) {
    if (
      (id === "consulta" || id === "cargar" || id === "reporte" || id === "inventarios") &&
      !canAdmin
    ) {
      return;
    }
    setView(id);
    setMenuOpen(false);
  }

  async function salir() {
    sessionStorage.removeItem(SESSION_KEY);
    setUser(null);
    setView("inicio");
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      // La sesión local ya se cerró.
    }
  }

  if (!sessionReady) {
    return null;
  }

  if (!user) {
    return <Login onSuccess={entrar} />;
  }

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <button
          type="button"
          className={styles.menuToggle}
          aria-label="Abrir menú"
          onClick={() => setMenuOpen(true)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" />
          </svg>
        </button>
        <span className={styles.sessionName} title={nombreSesion(user)}>
          {nombreSesion(user)}
        </span>
        <button type="button" className={styles.logoutButton} onClick={salir}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"
            />
          </svg>
          Salir
        </button>
      </header>

      <div className={styles.layout}>
        <button
          type="button"
          className={menuOpen ? `${styles.drawerBackdrop} ${styles.drawerBackdropOpen}` : styles.drawerBackdrop}
          aria-label="Cerrar menú"
          onClick={() => setMenuOpen(false)}
        />
        <aside className={menuOpen ? `${styles.sidebar} ${styles.sidebarOpen}` : styles.sidebar}>
          <div className={styles.brand}>
            <img src="/tristone.png" alt="Tristone" />
          </div>
          <p className={styles.navLabel}>Navegación</p>
          {navegacion.map(botonMenu)}
          {canAdmin && (
            <>
              <p className={styles.navLabelAdmin}>Administrador</p>
              {administracion.map(botonMenu)}
            </>
          )}
        </aside>

        <main className={styles.content}>
          {view === "inicio" && (
            <section>
              <h1 className={styles.dashTitle}>Sistema de Inventario Físico</h1>
              <p className={styles.dashHint}>Seleccione una opción para continuar</p>
              {activoListo && activo && (
                <p className={styles.activoBanner}>
                  Inventario activo: {activo.nombre}
                </p>
              )}
              {activoListo && !activo && (
                <p className={styles.activoBannerOff}>
                  No hay un inventario activo. El administrador debe activar uno antes de capturar.
                </p>
              )}
              {activoListo && activo && !activo.tieneFoto && (
                <p className={styles.activoBannerOff}>
                  {activo.nombre} no tiene foto cargada. Se necesita la foto para poder capturar y auditar.
                </p>
              )}
              <div className={styles.options}>
                <button
                  type="button"
                  className={
                    view === "capturar"
                      ? `${styles.option} ${styles.capture} ${styles.optionActive}`
                      : `${styles.option} ${styles.capture}`
                  }
                  onClick={() => abrirVista("capturar")}
                >
                  <span className={styles.optionIcon}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="currentColor" d={NAV_ICONS.capturar} />
                    </svg>
                  </span>
                  CAPTURAR INVENTARIO
                </button>
                <button
                  type="button"
                  className={
                    view === "auditar"
                      ? `${styles.option} ${styles.audit} ${styles.optionActive}`
                      : `${styles.option} ${styles.audit}`
                  }
                  onClick={() => canAudit && abrirVista("auditar")}
                  disabled={!canAudit}
                  title={
                    canAudit ? "" : "No tiene permiso para auditar inventario"
                  }
                >
                  <span className={styles.optionIcon}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="currentColor" d={NAV_ICONS.auditar} />
                    </svg>
                  </span>
                  AUDITAR INVENTARIO
                </button>
              </div>
            </section>
          )}

          {view === "capturar" &&
            (activoListo && activo?.tieneFoto ? (
              <CapturarInventario user={user} inventario={activo} />
            ) : (
              <p className={activoListo ? styles.activoBannerOff : styles.dashHint}>
                {activoListo
                  ? activo
                    ? `${activo.nombre} no tiene foto cargada. Se necesita la foto antes de capturar.`
                    : "No hay un inventario activo. Pida al administrador que active uno antes de capturar."
                  : "Cargando inventario activo..."}
              </p>
            ))}
          {view === "auditar" &&
            canAudit &&
            (activoListo && activo?.tieneFoto ? (
              <AuditarInventario user={user} inventario={activo} />
            ) : (
              <p className={activoListo ? styles.activoBannerOff : styles.dashHint}>
                {activoListo
                  ? activo
                    ? `${activo.nombre} no tiene foto cargada. Se necesita la foto antes de auditar.`
                    : "No hay un inventario activo. Pida al administrador que active uno antes de auditar."
                  : "Cargando inventario activo..."}
              </p>
            ))}

          {view === "inventarios" && canAdmin && (
            <InventariosAdmin onChange={setActivo} />
          )}

          {view === "consulta" && canAdmin && <CapturaTable />}

          {view === "reporte" && canAdmin && <Reporte />}

          {view === "cargar" && canAdmin && (
            <section className={styles.inventarios}>
              <h1>Cargar foto</h1>
              <div className={styles.fotoBarra}>
                <span className={styles.fotoNombre}>
                  {activoListo
                    ? activo?.nombre || "Sin inventario activo"
                    : "Cargando..."}
                </span>
                <div className={styles.fotoAcciones}>
                  <button
                    type="button"
                    className={mb52Loaded ? styles.fotoBotonListo : styles.fotoBoton}
                    onClick={() => setConfirmarFoto("MB52")}
                    disabled={busy || !cargasReady || mb52Loaded || !activo}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d={
                          mb52Loaded
                            ? "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"
                            : "M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z"
                        }
                      />
                    </svg>
                    {mb52Loaded ? "MB52 listo" : mb52Loading ? "Subiendo..." : "MB52"}
                  </button>
                  <button
                    type="button"
                    className={zlx03Loaded ? styles.fotoBotonListo : styles.fotoBoton}
                    onClick={() => setConfirmarFoto("ZLX03")}
                    disabled={busy || !cargasReady || zlx03Loaded || !activo}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d={
                          zlx03Loaded
                            ? "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"
                            : "M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z"
                        }
                      />
                    </svg>
                    {zlx03Loaded ? "ZLX03 listo" : zlx03Loading ? "Subiendo..." : "ZLX03"}
                  </button>
                  <button
                    type="button"
                    className={styles.fotoLimpiar}
                    aria-label="Limpiar foto"
                    title="Limpiar foto"
                    onClick={() => setConfirmarFoto("limpiar")}
                    disabled={busy || !cargasReady || !activo}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              {(mb52Status || zlx03Status) && (
                <div className={styles.fileInfo}>
                  {mb52Status && <p>{mb52Status}</p>}
                  {zlx03Status && <p>{zlx03Status}</p>}
                </div>
              )}

              <MaterialTable
                key={`${materialReload}-${activo?.inventario_id || "ninguno"}`}
                inventario={activo}
              />
            </section>
          )}
        </main>
      </div>

      {confirmarFoto && (
        <div
          className={styles.overlay}
          onClick={() => setConfirmarFoto(null)}
        >
          <div
            className={
              confirmarFoto === "limpiar"
                ? `${styles.dialog} ${styles.dialogDanger}`
                : styles.dialog
            }
            role="dialog"
            aria-modal="true"
            aria-labelledby="foto-confirm-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="foto-confirm-title">
              {confirmarFoto === "limpiar" ? "Limpiar foto" : "Cargar foto"}
            </h2>
            <p>
              {confirmarFoto === "limpiar"
                ? `¿Estás seguro que quieres limpiar la foto de ${activo?.nombre || "este inventario"}?`
                : `¿Estás seguro que quieres cargar ${confirmarFoto} en ${activo?.nombre || "este inventario"}?`}
            </p>
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.confirmCancel}
                onClick={() => setConfirmarFoto(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={
                  confirmarFoto === "limpiar" ? styles.confirmDanger : styles.confirmOk
                }
                onClick={aceptarFoto}
              >
                {confirmarFoto === "limpiar" ? "Limpiar" : "Cargar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {modal && (
        <div
          className={styles.overlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="carga-titulo"
        >
          <div className={styles.dialog}>
            <h2 id="carga-titulo">{modal.title}</h2>
            <p>{modal.label}</p>
            <div className={styles.track} aria-hidden="true">
              <div className={styles.bar} style={{ width: `${modal.percent}%` }} />
            </div>
            <strong className={styles.percent}>{modal.percent}%</strong>
          </div>
        </div>
      )}
    </div>
  );
}
