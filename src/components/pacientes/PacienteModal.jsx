import { useState, useEffect } from 'react';
import HistorialRegistros from './HistorialRegistros';
import ReasignacionModal from "./ReasignacionModal";
import CitasPendientes from "./CitasPendientes";
import CitasCompletadas from "./CitasCompletadas";
import { obtenerRegistrosPaciente } from "../../services/evolucionesService";

export default function PacienteModal({
    pacienteSeleccionado,
    setPacienteSeleccionado,
    esAdmin,
    registroPaciente,
    setReintentarRegistro,
    setMostrarReasignacion,
    setProfesionalDestino,
    handleCancelarCita,
    actualizandoCitaId,
    mostrarReasignacion,
    profesionalesDestino,
    cargandoProfesionales,
    errorProfesionales,
    setReintentarProfesionales,
    profesionalDestino,
    reassignando,
    handleReasignarPaciente,
}) {
    const modalAbierto = Boolean(pacienteSeleccionado);

    useEffect(() => {
        if (!modalAbierto) return;

        const overflowAnterior = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = overflowAnterior;
        };
    }, [modalAbierto]);

    const [mostrarHistorial, setMostrarHistorial] = useState(false);
    const [registrosRecientes, setRegistrosRecientes] = useState([]);
    const [cargandoRegistros, setCargandoRegistros] = useState(false);
    const [errorRegistros, setErrorRegistros] = useState(null);
    const [reintentarRegistros, setReintentarRegistros] = useState(0);

    useEffect(() => {
        const pacienteId = registroPaciente?.pacienteId;

        if (!modalAbierto || !pacienteId) {
            setRegistrosRecientes([]);
            setCargandoRegistros(
                Boolean(modalAbierto && registroPaciente?.cargando)
            );
            setErrorRegistros(null);
            return;
        }

        let activo = true;

        const cargarRegistros = async () => {
            try {
                setCargandoRegistros(true);
                setErrorRegistros(null);

                const registros = await obtenerRegistrosPaciente(pacienteId);

                if (activo) {
                    setRegistrosRecientes([
                        registros.find(
                            (registro) =>
                                registro.tipo_registro === "evaluacion_inicial"
                        ),
                        registros.find(
                            (registro) =>
                                registro.tipo_registro ===
                                "evolucion_seguimiento"
                        ),
                    ].filter(Boolean));
                }
            } catch (err) {
                console.error("Error al cargar los registros recientes:", err);

                if (activo) {
                    setErrorRegistros(
                        "No se pudieron cargar las últimas notas clínicas."
                    );
                }
            } finally {
                if (activo) setCargandoRegistros(false);
            }
        };

        cargarRegistros();

        return () => {
            activo = false;
        };
    }, [modalAbierto, registroPaciente?.pacienteId, reintentarRegistros]);

    const resumirRegistro = (registro) => {
        const datos = registro.datos_formulario || {};
        const clavesPreferidas =
            registro.tipo_registro === "evaluacion_inicial"
                ? [
                    "motivo_consulta",
                    "tf_motivo_consulta",
                    "plan_tratamiento",
                    "tf_plan_tratamiento",
                    "diagnostico",
                    "tf_diagnostico",
                ]
                : [
                    "evolucion",
                    "observaciones_clinicas",
                    "cumplimiento",
                    "compromiso",
                ];
        const campos = clavesPreferidas
            .filter((clave) => datos[clave])
            .map((clave) => ({
                etiqueta: clave
                    .replace(/^tf_/, "")
                    .replace(/_/g, " ")
                    .replace(/^./, (letra) => letra.toUpperCase()),
                valor: String(datos[clave]).slice(0, 280),
            }));

        if (campos.length === 0) {
            Object.entries(datos)
                .filter(
                    ([clave, valor]) =>
                        valor &&
                        typeof valor === "string" &&
                        !/firma|hora|nombre_paciente|identificacion|fecha_nacimiento/i.test(
                            clave
                        )
                )
                .slice(0, 2)
                .forEach(([clave, valor]) => {
                    campos.push({
                        etiqueta: clave.replace(/_/g, " "),
                        valor: valor.slice(0, 280),
                    });
                });
        }

        return campos.slice(0, 2);
    };

    const formatearFechaRegistro = (fecha) =>
        fecha
            ? new Date(fecha).toLocaleString("es-CO")
            : "Fecha no disponible";

    if (!pacienteSeleccionado) return null;



    return (
        <div
            className="modal-overlay"
            onClick={() => setPacienteSeleccionado(null)}
        >
            <div
                className="modal-content"
                onClick={(event) => event.stopPropagation()}
            >
                <header className="modal-header">
                    <div className="modal-title-box">
                        <h2>{pacienteSeleccionado.nombre}</h2>

                        <p>
                            Identificación: {pacienteSeleccionado.identificacion}
                        </p>
                    </div>

                    <button
                        type="button"
                        className="btn-close-modal"
                        onClick={() => setPacienteSeleccionado(null)}
                    >
                        ✕
                    </button>
                </header>

                <div className="modal-body-scroll">
                    <div className="modal-patient-info">

                        {pacienteSeleccionado.telefono && (
                            <p>
                                <strong>Teléfono:</strong>{" "}
                                {pacienteSeleccionado.telefono}
                            </p>
                        )}

                        {pacienteSeleccionado.direccion && (
                            <p>
                                <strong>Dirección:</strong>{" "}
                                {pacienteSeleccionado.direccion}
                            </p>
                        )}

                        {pacienteSeleccionado.municipio && (
                            <p>
                                <strong>Ciudad/Municipio:</strong>{" "}
                                {pacienteSeleccionado.municipio}
                            </p>
                        )}

                        {esAdmin && (
                            <div className="reasignacion-paciente">
                                <div>
                                    <strong>Profesional asignado:</strong>{" "}

                                    {registroPaciente.cargando
                                        ? "Consultando..."
                                        : registroPaciente.profesional || "Sin asignar"}

                                    {registroPaciente.error && (
                                        <div className="reasignacion-error">
                                            <p>{registroPaciente.error}</p>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setReintentarRegistro(
                                                        (prev) => prev + 1
                                                    )
                                                }
                                            >
                                                Reintentar
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    className="btn-reasignar-paciente"
                                    disabled={
                                        registroPaciente.cargando ||
                                        Boolean(registroPaciente.error) ||
                                        !registroPaciente.pacienteId
                                    }
                                    onClick={() => {
                                        setProfesionalDestino("");
                                        setMostrarReasignacion(true);
                                    }}
                                >
                                    {registroPaciente.profesional
                                        ? "Reasignar"
                                        : "Asignar"}
                                </button>
                            </div>
                        )}

                        <div className="sesiones-counter-box">
                            <span>
                                <strong>Sesiones Atendidas:</strong>{" "}
                                {pacienteSeleccionado.sesionesRealizadas || 0}
                            </span>
                        </div>

                        <section className="registros-recientes">
                            <h3>Últimos registros clínicos</h3>

                            {cargandoRegistros ||
                            (modalAbierto &&
                                (registroPaciente?.cargando ||
                                    (!registroPaciente?.pacienteId &&
                                        !registroPaciente?.error))) ? (
                                <p>Cargando últimas notas...</p>
                            ) : errorRegistros || registroPaciente?.error ? (
                                <div className="registros-recientes-error">
                                    <p>
                                        {errorRegistros ||
                                            "No se pudo consultar el registro del paciente."}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (registroPaciente?.error) {
                                                setReintentarRegistro(
                                                    (prev) => prev + 1
                                                );
                                            } else {
                                                setReintentarRegistros(
                                                    (prev) => prev + 1
                                                );
                                            }
                                        }}
                                    >
                                        Reintentar
                                    </button>
                                </div>
                            ) : registrosRecientes.length === 0 ? (
                                <p>
                                    Este paciente todavía no tiene evaluaciones
                                    ni evoluciones registradas.
                                </p>
                            ) : (
                                <div className="registros-recientes-lista">
                                    {registrosRecientes.map((registro) => (
                                        <article
                                            key={registro.id}
                                            className="registro-reciente-item"
                                        >
                                            <div className="registro-reciente-encabezado">
                                                <strong>
                                                    {registro.tipo_registro ===
                                                    "evaluacion_inicial"
                                                        ? "Evaluación inicial"
                                                        : "Evolución de seguimiento"}
                                                </strong>
                                                <small>
                                                    {formatearFechaRegistro(
                                                        registro.created_at
                                                    )}
                                                </small>
                                            </div>
                                            {resumirRegistro(registro).map(
                                                (campo) => (
                                                    <p key={campo.etiqueta}>
                                                        <strong>
                                                            {campo.etiqueta}:
                                                        </strong>{" "}
                                                        {campo.valor}
                                                    </p>
                                                )
                                            )}
                                        </article>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>

                    <CitasPendientes
                        citas={pacienteSeleccionado.citasPendientes || []}
                        actualizandoCitaId={actualizandoCitaId}
                        onCancelarCita={handleCancelarCita}
                    />

                    <CitasCompletadas
                        citas={pacienteSeleccionado.citasAtendidas || []}
                    />
                </div>

                <footer className="modal-footer">
                    <button
                        type="button"
                        className="btn-close-modal-bottom"
                        onClick={() => setPacienteSeleccionado(null)}
                    >
                        Cerrar
                    </button>
                </footer>
            </div>



            {
                esAdmin && (
                    <ReasignacionModal
                        pacienteSeleccionado={pacienteSeleccionado}
                        registroPaciente={registroPaciente}
                        mostrarReasignacion={mostrarReasignacion}
                        setMostrarReasignacion={setMostrarReasignacion}
                        profesionalesDestino={profesionalesDestino}
                        cargandoProfesionales={cargandoProfesionales}
                        errorProfesionales={errorProfesionales}
                        setReintentarProfesionales={setReintentarProfesionales}
                        profesionalDestino={profesionalDestino}
                        setProfesionalDestino={setProfesionalDestino}
                        reassignando={reassignando}
                        handleReasignarPaciente={handleReasignarPaciente}
                    />
                )
            }

            {
                esAdmin && mostrarHistorial && (
                    <HistorialRegistros
                        pacienteId={registroPaciente.pacienteId}
                        paciente={pacienteSeleccionado}
                        onCerrar={() => setMostrarHistorial(false)}
                    />
                )
            }
        </div >
    );
}
