"use client";

export default function ConfiguracionCiclosPlaceholder() {
  return (
    <div>
      <p>
        Desde aquí se cargará la base de predios (del orden de 400 mil registros)
        y se armarán los ciclos de lectura.
      </p>
      <p>
        Cada ciclo agrupa predios y se asigna a un lector para su jornada. La
        toma usa esa programación.
      </p>
      <p>
        El import y el modelo de datos quedan pendientes de la estructura que
        envíes.
      </p>
    </div>
  );
}
