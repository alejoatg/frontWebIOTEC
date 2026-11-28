"use client";

export default function TomaLecturasPlaceholder() {
  return (
    <div>
      <p>
        Aquí el lector verá los predios de su ciclo de trabajo y tomará la
        lectura de cada uno.
      </p>
      <p>Por lugar se capturan tres datos:</p>
      <ul>
        <li>
          <strong>Lectura</strong> — número entero
        </li>
        <li>
          <strong>Observación</strong> — opcional, desde un catálogo
        </li>
        <li>
          <strong>Foto</strong> — opcional
        </li>
      </ul>
      <p>
        La lista y la jornada se conectan cuando carguemos la base de predios y
        los ciclos.
      </p>
    </div>
  );
}
