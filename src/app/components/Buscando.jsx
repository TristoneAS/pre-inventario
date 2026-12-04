"use client";

import { useCallback, useRef, useState } from "react";
import shell from "../page.module.css";
import styles from "./Buscando.module.css";

const DEMORA = 500;

export function useMarcaBusqueda() {
  const motivo = useRef("carga");
  const token = useRef(0);
  const [tick, setTick] = useState(0);
  const [abierta, setAbierta] = useState(false);

  const marcar = useCallback(() => {
    motivo.current = "buscar";
    setTick((n) => n + 1);
  }, []);

  const cerrar = useCallback(() => {
    motivo.current = "carga";
    setAbierta(false);
  }, []);

  const preparar = useCallback((cancelado) => {
    const esBuscar = motivo.current === "buscar";
    const actual = ++token.current;
    const commit = esBuscar
      ? window.setTimeout(() => {
          if (!cancelado.current && motivo.current === "buscar") {
            motivo.current = "carga";
          }
        }, 0)
      : 0;
    const timer = esBuscar
      ? window.setTimeout(() => {
          if (!cancelado.current && actual === token.current) setAbierta(true);
        }, DEMORA)
      : 0;

    return (finalizo) => {
      window.clearTimeout(timer);
      window.clearTimeout(commit);
      if (!finalizo || cancelado.current || actual !== token.current) {
        if (!finalizo && actual === token.current) setAbierta(false);
        return;
      }
      setAbierta(false);
    };
  }, []);

  return { tick, abierta, marcar, preparar, cerrar };
}

export default function Buscando({ abierto }) {
  if (!abierto) return null;

  return (
    <div
      className={shell.overlay}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="buscando-titulo"
    >
      <div className={shell.dialog}>
        <div className={styles.rueda} aria-hidden="true" />
        <h2 id="buscando-titulo">Buscando</h2>
      </div>
    </div>
  );
}
